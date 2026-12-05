// Needs Postgres: run it with scripts/test-integration.sh
import { randomBytes } from 'crypto';
import type { Knex } from 'knex';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { reviewFeedback, sendFeedbackDigest } from '../src/feedback';
import { runMigrations } from '../src/migrate';

// The account address is encrypted with keys this test doesn't have
vi.mock('../src/emails', () => ({
  decryptUserEmail: (bytes: Uint8Array) => {
    if (Buffer.from(bytes).toString() === 'broken') {
      throw new Error('unreadable');
    }

    return `${Buffer.from(bytes).toString()}@account.test`;
  },
}));

const enabled = process.env.INTEGRATION_TESTS === 'true';

describe.skipIf(!enabled)('reviewing feedback', () => {
  let admin: Knex;
  let knex: Knex;
  let database: string;

  beforeAll(async () => {
    const { getKnexConfig } = await import('../src/postgres');
    const make = (await import('knex')).default as any;

    admin = make(getKnexConfig());
    database = `feedback_test_${randomBytes(6).toString('hex')}`;

    await admin.raw(`CREATE DATABASE ${database}`);

    const config = getKnexConfig();

    knex = make({
      ...config,
      connection: { ...(config.connection as object), database },
    });

    await runMigrations(knex);
  });

  afterAll(async () => {
    await knex?.destroy();
    await admin?.raw(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
    await admin?.destroy();
  });

  const bytes = Buffer.from([0]);

  async function addUser(
    id: string,
    email: string,
    { verified = true, demo = false } = {},
  ) {
    await knex.raw(
      `insert into public.users (id, starting_page_id, personal_group_id,
         public_keyring, encrypted_private_keyring, encrypted_symmetric_keyring,
         encrypted_default_arrow, encrypted_default_note, encrypted_email,
         email_hash, encrypted_rehashed_login_hash, email_verified, demo)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        id,
        id,
        ...Array(5).fill(bytes),
        Buffer.from(email),
        Buffer.from(id),
        bytes,
        verified,
        demo,
      ],
    );
  }

  async function addFeedback(
    message: string,
    {
      userId = null,
      replyEmail = null,
    }: { userId?: string | null; replyEmail?: string | null } = {},
  ) {
    const { rows } = await knex.raw(
      `insert into public.feedback (user_id, message, reply_email)
       values (?, ?, ?) returning id`,
      [userId, message, replyEmail],
    );

    return String(rows[0].id);
  }

  const row = async (id: string) =>
    (await knex('feedback').where('id', id).first()) as any;

  it('tells the address they gave, once', async () => {
    const id = await addFeedback('hello', { replyEmail: 'a@example.test' });
    const send = vi.fn(async () => {});

    expect(
      await reviewFeedback({ knex, id, response: ' Thanks! ', send }),
    ).toEqual({ status: 'thanked', to: 'a@example.test' });

    expect(send).toHaveBeenCalledWith({
      to: 'a@example.test',
      message: 'hello',
      response: 'Thanks!',
    });

    const stored = await row(id);

    expect(stored.reviewed_at).not.toBeNull();
    expect(stored.thanked_at).not.toBeNull();
    expect(stored.response).toBe('Thanks!');

    await expect(reviewFeedback({ knex, id, send })).rejects.toThrow(
      /already told/,
    );
    expect(send).toHaveBeenCalledOnce();
  });

  it('tells a signed-in sender at their account address', async () => {
    await addUser('a'.repeat(21), 'jane');

    const id = await addFeedback('from jane', { userId: 'a'.repeat(21) });
    const send = vi.fn(async () => {});

    expect(await reviewFeedback({ knex, id, send })).toEqual({
      status: 'thanked',
      to: 'jane@account.test',
    });
  });

  it('prefers the address they gave over their account address', async () => {
    await addUser('b'.repeat(21), 'bob');

    const id = await addFeedback('x', {
      userId: 'b'.repeat(21),
      replyEmail: 'other@example.test',
    });

    expect(
      (await reviewFeedback({ knex, id, send: async () => {} })) as any,
    ).toMatchObject({ to: 'other@example.test' });
  });

  it('has no one to tell when it was anonymous or from a visitor', async () => {
    const id = await addFeedback('anonymous');
    const send = vi.fn(async () => {});

    expect(await reviewFeedback({ knex, id, send })).toEqual({
      status: 'reviewed',
    });
    expect(send).not.toHaveBeenCalled();
    expect((await row(id)).reviewed_at).not.toBeNull();
    expect((await row(id)).thanked_at).toBeNull();
  });

  it('never mails an unverified, demo or unreadable account', async () => {
    await addUser('c'.repeat(21), 'carl', { verified: false });
    await addUser('d'.repeat(21), 'dana', { demo: true });
    await addUser('e'.repeat(21), 'broken');

    const send = vi.fn(async () => {});

    for (const user of ['c', 'd', 'e']) {
      const id = await addFeedback('x', { userId: user.repeat(21) });

      expect(await reviewFeedback({ knex, id, send })).toEqual({
        status: 'reviewed',
      });
    }

    expect(send).not.toHaveBeenCalled();
  });

  it('can be repeated when the mail failed, and then tells them once', async () => {
    const id = await addFeedback('retry', { replyEmail: 'r@example.test' });

    await expect(
      reviewFeedback({
        knex,
        id,
        response: 'Fixed',
        send: async () => {
          throw new Error('SES is down');
        },
      }),
    ).rejects.toThrow(/SES is down/);

    expect((await row(id)).reviewed_at).not.toBeNull();
    expect((await row(id)).thanked_at).toBeNull();

    const send = vi.fn(async () => {});

    // The answer written the first time is kept
    await reviewFeedback({ knex, id, send });

    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ response: 'Fixed' }),
    );
    expect((await row(id)).thanked_at).not.toBeNull();
  });

  it('refuses feedback that does not exist', async () => {
    await expect(
      reviewFeedback({ knex, id: '999999', send: async () => {} }),
    ).rejects.toThrow(/no feedback/);
  });

  describe('the digest', () => {
    beforeEach(async () => {
      await knex('feedback').update({ notified_at: knex.fn.now() });
    });

    it('mails what was never mailed, oldest first, and marks only that', async () => {
      const a = await addFeedback('first');
      const b = await addFeedback('second', { replyEmail: 'x@example.test' });
      const send = vi.fn(async () => {});

      expect(await sendFeedbackDigest({ knex, send })).toEqual({
        sent: 2,
        remaining: 0,
      });
      expect(send.mock.calls[0][0].map((i: any) => i.id)).toEqual([a, b]);
      expect(send.mock.calls[0][0][1]).toMatchObject({
        message: 'second',
        replyEmail: 'x@example.test',
        userId: null,
      });
      expect((await row(a)).notified_at).not.toBeNull();

      // Nothing new: nothing is mailed
      expect(await sendFeedbackDigest({ knex, send })).toEqual({
        sent: 0,
        remaining: 0,
      });
      expect(send).toHaveBeenCalledOnce();
    });

    it('sends feedback that was read but never mailed, and not the reverse', async () => {
      const id = await addFeedback('read already');

      await knex('feedback')
        .where('id', id)
        .update({ reviewed_at: new Date() });

      const send = vi.fn(async () => {});

      await sendFeedbackDigest({ knex, send });

      expect(send.mock.calls[0][0].map((i: any) => i.id)).toEqual([id]);
    });

    it('keeps everything for the next time when the mail fails', async () => {
      const id = await addFeedback('retry me');

      await expect(
        sendFeedbackDigest({
          knex,
          send: async () => {
            throw new Error('SES is down');
          },
        }),
      ).rejects.toThrow('SES is down');
      expect((await row(id)).notified_at).toBeNull();

      const send = vi.fn(async () => {});

      await sendFeedbackDigest({ knex, send });

      expect(send.mock.calls[0][0].map((i: any) => i.id)).toEqual([id]);
    });

    it('caps the size, and leaves the rest for the next digest', async () => {
      const ids = [
        await addFeedback('1'),
        await addFeedback('2'),
        await addFeedback('3'),
      ];
      const send = vi.fn(async () => {});

      expect(await sendFeedbackDigest({ knex, send, size: 2 })).toEqual({
        sent: 2,
        remaining: 1,
      });
      expect(send.mock.calls[0][1]).toBe(1);
      expect((await row(ids[2])).notified_at).toBeNull();
    });

    it('does not mail feedback that arrives while it is sending', async () => {
      await addFeedback('before');

      let late = '';
      const send = vi.fn(async () => {
        late = await addFeedback('during');
      });

      await sendFeedbackDigest({ knex, send });

      expect((await row(late)).notified_at).toBeNull();
    });

    it('does not send the same feedback twice when two runs overlap', async () => {
      await addFeedback('once');

      const send = vi.fn(async () => {
        await new Promise((resolve) => setTimeout(resolve, 200));
      });

      const results = await Promise.all([
        sendFeedbackDigest({ knex, send }),
        sendFeedbackDigest({ knex, send }),
      ]);

      expect(send).toHaveBeenCalledOnce();
      expect(results.map((r) => r.sent).sort()).toEqual([0, 1]);
    });
  });
});
