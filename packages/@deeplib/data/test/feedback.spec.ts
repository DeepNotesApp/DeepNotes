// Needs Postgres: run it with scripts/test-integration.sh
import { randomBytes } from 'crypto';
import type { Knex } from 'knex';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { reviewFeedback } from '../src/feedback';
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
});
