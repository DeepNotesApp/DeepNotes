// Needs a throwaway Postgres: run it with scripts/test-integration.sh
//
// Deleting an account without logging in, from the request to the scheduler's run
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { createGroup, createUser, newId, stubSecrets } from './support/world';

const enabled = process.env.INTEGRATION_TESTS === 'true';
const DAY = 24 * 60 * 60 * 1000;

const mails: { to: string[]; subject: string; text: string }[] = [];
const sendMail = vi.fn(async (mail: any) => void mails.push(mail));

vi.mock('@deeplib/mail', async (original) => ({
  ...(await original<object>()),
  sendMail: (mail: any) => sendMail(mail),
}));

if (enabled) {
  stubSecrets();
}

describe.skipIf(!enabled)('deleting an account by mail', () => {
  let knex: any;
  let data: typeof import('@deeplib/data');
  let api: typeof import('../src/trpc/api/users/account/deletion-by-mail');
  let dataAbstraction: any;

  const outcomes: string[] = [];
  const deleteCustomer = vi.fn(async (_id: string) => {});
  const notify = vi.fn(async (_email: string, outcome: string) => {
    outcomes.push(outcome);
  });

  beforeAll(async () => {
    vi.stubEnv('SEND_EMAILS', 'true');
    vi.stubEnv('CLIENT_URL', 'https://notes.test');

    const support = await import(
      '../../../packages/@deeplib/data/test/support/data'
    );

    knex = support.getKnex();
    dataAbstraction = support.dataAbstraction();
    data = await import('@deeplib/data');
    api = await import('../src/trpc/api/users/account/deletion-by-mail');
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await knex?.destroy();
  });

  beforeEach(async () => {
    await knex('account_deletions').delete();
    mails.length = 0;
    outcomes.length = 0;
    sendMail.mockClear();
    deleteCustomer.mockReset();
    notify.mockClear();
  });

  const ctx = () =>
    ({
      req: { headers: {}, socket: { remoteAddress: '203.0.113.9' } },
      rateLimits: {
        hit: async () => 1,
        clear: async () => {},
        release: async () => {},
      },
      usingLocks: async (_: unknown, action: any) => await action([]),
    }) as any;

  const request = (email: string) =>
    api.requestDeletion({ ctx: ctx(), input: { email } });
  const confirm = (code: string) =>
    api.confirmDeletion({ ctx: ctx(), input: { code } });
  const cancel = (code: string) =>
    api.cancelDeletion({ ctx: ctx(), input: { code } });

  const run = (daysFromNow = 0) =>
    data.cleanAccountDeletions(
      dataAbstraction,
      async (_, action) => await action(),
      {
        deleteCustomer,
        notify,
        now: new Date(Date.now() + daysFromNow * DAY),
      },
    );

  async function person(changes: object = {}) {
    const user = await createUser(knex, 'basic');
    const email = `${user.id.toLowerCase()}@example.com`;

    await knex('users')
      .where('id', user.id)
      .update({
        email_hash: Buffer.from(data.hashUserEmail(email)),
        encrypted_email: Buffer.from(data.encryptUserEmail(email)),
        email_verified: true,
        ...changes,
      });

    return { ...user, email };
  }

  /** The code of the last mail, which must be a link of this kind */
  function lastCode(kind: 'confirm' | 'keep') {
    const match = new RegExp(
      `https://notes\\.test/delete-account/${kind}#([\\w-]{21})`,
    ).exec(mails.at(-1)?.text ?? '');

    if (match == null) {
      throw new Error(`The last mail has no ${kind} link`);
    }

    return match[1];
  }

  async function confirmed(changes: object = {}) {
    const user = await person(changes);

    await request(user.email);
    await confirm(lastCode('confirm'));

    return user;
  }

  const exists = async (id: string) =>
    (await knex('users').where('id', id).first()) != null;

  async function session(userId: string, at: Date) {
    const deviceId = newId();

    await knex('devices').insert({
      id: deviceId,
      user_id: userId,
      hash: Buffer.from(deviceId),
    });
    await knex('sessions').insert({
      id: newId(),
      user_id: userId,
      device_id: deviceId,
      creation_date: new Date(Date.now() - 30 * DAY),
      last_refresh_date: at,
      expiration_date: new Date(Date.now() + DAY),
      encryption_key: Buffer.alloc(1),
      refresh_code: newId(),
    });
  }

  it('deletes only after the link, the wait and the scheduler', async () => {
    const user = await person();

    await request(user.email);
    expect(mails[0].to).toEqual([user.email]);

    await run(30);
    expect(await exists(user.id)).toBe(true);

    await request(user.email);
    const { deleteAt } = await confirm(lastCode('confirm'));
    expect(new Date(deleteAt).getTime() - Date.now()).toBeGreaterThan(
      6.9 * DAY,
    );

    expect(await run(6.9)).toBe(true);
    expect(await exists(user.id)).toBe(true);

    expect(await run(7.1)).toBe(true);
    expect(await exists(user.id)).toBe(false);
    expect(await knex('account_deletions').where('user_id', user.id)).toEqual(
      [],
    );
    expect(notify).toHaveBeenCalledWith(user.email, 'deleted');
  });

  it('says nothing about addresses without a verified account', async () => {
    const unverified = await person({ email_verified: false });

    await expect(request('nobody@example.com')).resolves.toBeUndefined();
    await expect(request(unverified.email)).resolves.toBeUndefined();
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('takes each code once, only for what its mail said, and stores no code', async () => {
    const user = await person();

    await request(user.email);
    const code = lastCode('confirm');

    await expect(cancel(code)).rejects.toThrow('not valid');

    await confirm(code);
    await expect(confirm(code)).rejects.toThrow('not valid');
    await expect(cancel(code)).rejects.toThrow('not valid');
    await expect(confirm(lastCode('keep'))).rejects.toThrow('not valid');

    const row = await knex('account_deletions').first();
    expect(row.code_hash.toString('utf8')).not.toContain(lastCode('keep'));
  });

  it('refuses a link older than an hour', async () => {
    const user = await person();

    await request(user.email);
    await knex('account_deletions').update({
      code_expires_at: new Date(Date.now() - 1000),
    });

    await expect(confirm(lastCode('confirm'))).rejects.toThrow('not valid');
  });

  it('keeps the account when the link to cancel is used', async () => {
    const user = await confirmed();

    await cancel(lastCode('keep'));
    await run(8);

    expect(await exists(user.id)).toBe(true);
    expect(outcomes).toEqual([]);
  });

  it('sends the link to cancel again without moving the date', async () => {
    const user = await confirmed();
    const before = await knex('account_deletions').first();
    const old = lastCode('keep');

    await request(user.email);

    const after = await knex('account_deletions').first();
    expect(after.delete_at).toEqual(before.delete_at);
    await expect(cancel(old)).rejects.toThrow('not valid');
    await cancel(lastCode('keep'));
  });

  it('is cancelled by using the account, not by an older session', async () => {
    const [idle, active] = [await person(), await person()];

    await session(idle.id, new Date(Date.now() - DAY));

    for (const user of [idle, active]) {
      await request(user.email);
      await confirm(lastCode('confirm'));
    }

    await session(active.id, new Date(Date.now() + 1000));

    // Seen on the next run, long before the date
    await run();
    expect(notify.mock.calls).toEqual([[active.email, 'used']]);

    await run(8);
    expect(await exists(active.id)).toBe(true);
    expect(await exists(idle.id)).toBe(false);
  });

  it('does not schedule anything when the mail to cancel cannot be sent', async () => {
    const user = await person();

    await request(user.email);
    const code = lastCode('confirm');

    sendMail.mockRejectedValueOnce(new Error('Failed to send mail.'));
    await expect(confirm(code)).rejects.toThrow('Failed to send');
    expect((await knex('account_deletions').first()).delete_at).toBeNull();

    // The same link still works
    await confirm(code);
  });

  it('refuses the only owner of a group with others, also when due', async () => {
    const [owner, member] = [await person(), await person()];
    const members: [string, string][] = [
      [owner.id, 'owner'],
      [member.id, 'member'],
    ];

    await request(owner.email);
    const code = lastCode('confirm');
    const groupId = await createGroup(knex, members);

    await expect(confirm(code)).rejects.toThrow('only owner');

    await knex('groups').where('id', groupId).delete();
    await confirm(code);
    await createGroup(knex, members);

    expect(await run(8)).toBe(true);
    expect(await exists(owner.id)).toBe(true);
    expect(outcomes).toEqual(['only-owner']);
    expect(await knex('account_deletions')).toEqual([]);
  });

  it('keeps a paying account until Stripe has let its customer go', async () => {
    const user = await confirmed({ customer_id: `cus_${newId()}` });

    deleteCustomer.mockRejectedValueOnce(new Error('offline'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(await run(8)).toBe(false);
    expect(await exists(user.id)).toBe(true);
    log.mockRestore();

    expect(await run(8)).toBe(true);
    expect(await exists(user.id)).toBe(false);
  });
});
