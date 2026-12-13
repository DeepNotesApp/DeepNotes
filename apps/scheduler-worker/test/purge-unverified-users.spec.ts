// Needs a throwaway Postgres: run it with scripts/test-integration.sh
import { randomBytes } from 'crypto';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

const enabled = process.env.INTEGRATION_TESTS === 'true';
const DAY = 24 * 60 * 60 * 1000;

describe.skipIf(!enabled)('unverified sign-up purge', () => {
  let knex: any;
  let emails: typeof import('@deeplib/data');
  let purge: (options?: { limit?: number }) => Promise<any>;

  const newId = () => randomBytes(16).toString('base64url').slice(0, 21);
  const ago = (days: number) => new Date(Date.now() - days * DAY);

  async function createUser(options: {
    ageDays: number;
    sessionIdleDays?: number;
    /** Set for a sign-up never verified, whose link expired this long ago */
    expiredDaysAgo?: number;
  }) {
    const [id, groupId, pageId] = [newId(), newId(), newId()];

    await knex('users').insert({
      id,
      creation_date: ago(options.ageDays),
      starting_page_id: pageId,
      personal_group_id: groupId,
      public_keyring: Buffer.alloc(1),
      encrypted_private_keyring: Buffer.alloc(1),
      encrypted_symmetric_keyring: Buffer.alloc(1),
      encrypted_default_arrow: Buffer.alloc(1),
      encrypted_default_note: Buffer.alloc(1),
      encrypted_rehashed_login_hash: Buffer.alloc(1),
      email_hash: randomBytes(32),
      encrypted_email: Buffer.from(
        emails.encryptUserEmail(`${id}@example.com`),
      ),
      email_verified: options.expiredDaysAgo == null,
      email_verification_expiration_date:
        options.expiredDaysAgo == null ? null : ago(options.expiredDaysAgo),
    });
    await knex('groups').insert({
      id: groupId,
      main_page_id: pageId,
      user_id: id,
      encrypted_name: Buffer.alloc(1),
      public_keyring: Buffer.alloc(1),
      encrypted_private_keyring: Buffer.alloc(1),
      encrypted_content_keyring: Buffer.alloc(1),
    });
    await knex('pages').insert({
      id: pageId,
      group_id: groupId,
      encrypted_relative_title: Buffer.alloc(1),
      encrypted_absolute_title: Buffer.alloc(1),
      encrypted_symmetric_keyring: Buffer.alloc(1),
    });
    await knex('group_members').insert({
      user_id: id,
      group_id: groupId,
      role: 'owner',
      encrypted_internal_keyring: Buffer.alloc(1),
    });

    if (options.sessionIdleDays != null) {
      const deviceId = newId();

      await knex('devices').insert({
        id: deviceId,
        user_id: id,
        hash: randomBytes(8),
      });
      await knex('sessions').insert({
        id: newId(),
        user_id: id,
        device_id: deviceId,
        creation_date: ago(options.ageDays),
        last_refresh_date: ago(options.sessionIdleDays),
        expiration_date: ago(-30),
        encryption_key: Buffer.alloc(1),
        refresh_code: newId(),
      });
    }

    return { id, groupId, pageId };
  }

  const exists = async (table: string, id: string) =>
    (await knex(table).where('id', id).first()) != null;

  beforeAll(async () => {
    const sodium = (await import('libsodium-wrappers-sumo')).default;
    await sodium.ready;

    vi.stubEnv(
      'USER_EMAIL_ENCRYPTION_KEY',
      Buffer.alloc(32, 1).toString('base64'),
    );
    vi.stubEnv('USER_EMAIL_SECRET', 'test-secret');
    Object.assign(process.env, { POSTGRES_SSL: 'false' });

    const support = await import('./support/data');
    support.getKnex();
    knex = (await import('@deeplib/db')).UserModel.knex();
    emails = await import('@deeplib/data');
    purge = (options) =>
      emails.purgeUnverifiedUsers(support.dataAbstraction(), options);
  });

  beforeEach(async () => {
    await knex('feedback').delete();
    await knex('sessions').delete();
    await knex('devices').delete();
    await knex('group_members').delete();
    await knex('pages').delete();
    await knex('groups').delete();
    await knex('users').delete();
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await knex?.destroy();
  });

  it('deletes sign-ups never verified, a week after their link expired', async () => {
    const abandoned = await createUser({ ageDays: 40, expiredDaysAgo: 8 });
    const justExpired = await createUser({ ageDays: 40, expiredDaysAgo: 6 });
    const verified = await createUser({ ageDays: 400 });
    // Should not happen; if it did, somebody's notes would be in there
    const used = await createUser({
      ageDays: 40,
      expiredDaysAgo: 30,
      sessionIdleDays: 20,
    });

    expect(await purge()).toEqual({ found: 1, deleted: 1, failed: 0 });
    expect(await exists('users', abandoned.id)).toBe(false);
    expect(await exists('groups', abandoned.groupId)).toBe(false);
    expect(await exists('pages', abandoned.pageId)).toBe(false);

    for (const kept of [justExpired, verified, used]) {
      expect(await exists('users', kept.id)).toBe(true);
    }
  });

  it('respects the limit and continues on the next run', async () => {
    for (const expiredDaysAgo of [30, 31, 32]) {
      await createUser({ ageDays: 40, expiredDaysAgo });
    }

    expect((await purge({ limit: 2 })).deleted).toBe(2);
    expect((await purge({ limit: 2 })).deleted).toBe(1);
    expect((await purge({ limit: 2 })).found).toBe(0);
  });

  it('skips an account that cannot be deleted and carries on', async () => {
    const stuck = await createUser({ ageDays: 40, expiredDaysAgo: 31 });
    const other = await createUser({ ageDays: 40, expiredDaysAgo: 30 });

    // A shared group where it is the only owner among several members
    const sharedGroupId = newId();
    const guestId = (await createUser({ ageDays: 50 })).id;

    await knex('groups').insert({
      id: sharedGroupId,
      main_page_id: stuck.pageId,
      encrypted_name: Buffer.alloc(1),
      public_keyring: Buffer.alloc(1),
      encrypted_private_keyring: Buffer.alloc(1),
      encrypted_content_keyring: Buffer.alloc(1),
    });
    await knex('group_members').insert(
      [
        { user_id: stuck.id, group_id: sharedGroupId, role: 'owner' },
        { user_id: guestId, group_id: sharedGroupId, role: 'member' },
      ].map((member) => ({
        ...member,
        encrypted_internal_keyring: Buffer.alloc(1),
      })),
    );

    expect(await purge()).toEqual({ found: 2, deleted: 1, failed: 1 });
    expect(await exists('users', stuck.id)).toBe(true);
    expect(await exists('users', other.id)).toBe(false);
    expect(await exists('users', guestId)).toBe(true);
  });

  it('deletes the feedback of a purged account with it', async () => {
    const old = await createUser({ ageDays: 40, expiredDaysAgo: 30 });

    await knex('feedback').insert({
      user_id: old.id,
      message: 'my words',
      reply_email: 'me@example.test',
    });
    await knex('feedback').insert({ message: 'anonymous' });

    expect((await purge()).deleted).toBe(1);

    const left = await knex('feedback').select('message', 'reply_email');

    expect(left).toEqual([{ message: 'anonymous', reply_email: null }]);
  });
});
