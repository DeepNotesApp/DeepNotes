// Needs a throwaway Postgres: run it with scripts/test-integration.sh
import { randomBytes } from 'crypto';
import { mkdtempSync, readFileSync, rmSync } from 'fs';
import knexFactory from 'knex';
import { tmpdir } from 'os';
import path from 'path';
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

const OLD_KEY = Buffer.alloc(32, 1).toString('base64');
const NEW_KEY = Buffer.alloc(32, 2).toString('base64');

describe.skipIf(!enabled)('user email tools', () => {
  let knex: any;
  let directory: string;
  let oldEmails: typeof import('@deeplib/data');
  let rotation: typeof import('../src/rotate-user-email-key');
  let notice: typeof import('../src/web-only-notice');
  let newEmails: typeof import('@deeplib/data');

  const newId = () => randomBytes(16).toString('base64url').slice(0, 21);

  async function createUser(
    emails: typeof import('@deeplib/data'),
    email: string,
    columns: Record<string, unknown> = {},
  ) {
    const id = newId();

    await knex('users').insert({
      id,
      starting_page_id: newId(),
      personal_group_id: newId(),
      public_keyring: Buffer.alloc(1),
      encrypted_private_keyring: Buffer.alloc(1),
      encrypted_symmetric_keyring: Buffer.alloc(1),
      encrypted_default_arrow: Buffer.alloc(1),
      encrypted_default_note: Buffer.alloc(1),
      encrypted_rehashed_login_hash: Buffer.alloc(1),
      email_hash: randomBytes(32),
      encrypted_email: Buffer.from(emails.encryptUserEmail(email)),
      email_verified: true,
      ...columns,
    });

    return id;
  }

  const getUser = (id: string) => knex('users').where('id', id).first();

  beforeAll(async () => {
    const sodium = (await import('libsodium-wrappers-sumo')).default;
    await sodium.ready;

    vi.stubEnv('USER_EMAIL_ENCRYPTION_KEY', OLD_KEY);
    vi.stubEnv('USER_EMAIL_ENCRYPTION_KEY_FALLBACK', '');
    oldEmails = await import('@deeplib/data');
    // Each key is read once, on first use
    oldEmails.encryptUserEmail('warm-up@example.com');

    vi.resetModules();
    vi.stubEnv('USER_EMAIL_ENCRYPTION_KEY', NEW_KEY);
    vi.stubEnv('USER_EMAIL_ENCRYPTION_KEY_FALLBACK', OLD_KEY);
    newEmails = await import('@deeplib/data');
    rotation = await import('../src/rotate-user-email-key');
    notice = await import('../src/web-only-notice');

    knex = knexFactory({
      client: 'pg',
      connection: {
        host: process.env.POSTGRES_HOST,
        port: parseInt(process.env.POSTGRES_PORT!),
        user: process.env.POSTGRES_USER,
        password: process.env.POSTGRES_PASSWORD,
        database: process.env.POSTGRES_DATABASE,
      },
    });

    directory = mkdtempSync(path.join(tmpdir(), 'notice-'));
  });

  beforeEach(async () => {
    await knex('sessions').delete();
    await knex('devices').delete();
    await knex('users').delete();
  });

  afterAll(async () => {
    await knex?.destroy();
    vi.unstubAllEnvs();

    if (directory != null) {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  describe('key replacement', () => {
    const run = (apply: boolean) =>
      rotation.rotateUserEmailKey({ knex, apply, batchSize: 2 });

    it('changes nothing in a dry run', async () => {
      const id = await createUser(oldEmails, 'a@example.com');
      const before = await getUser(id);

      expect(await run(false)).toEqual({
        users: 1,
        outdated: 1,
        unreadable: [],
      });
      expect(await getUser(id)).toEqual(before);
    });

    it('moves every address, across batches, and can run again', async () => {
      const ids: string[] = [];

      for (let i = 0; i < 5; i++) {
        ids.push(await createUser(oldEmails, `user${i}@example.com`));
      }

      // One is in the middle of changing their address
      await knex('users')
        .where('id', ids[0])
        .update({
          encrypted_new_email: Buffer.from(
            oldEmails.encryptUserEmail('next@example.com'),
          ),
        });

      const current = await createUser(newEmails, 'current@example.com');
      const untouched = await getUser(current);

      expect(await run(true)).toEqual({
        users: 6,
        outdated: 5,
        unreadable: [],
      });
      expect(await run(false)).toMatchObject({ outdated: 0 });
      expect(await getUser(current)).toEqual(untouched);

      // Readable without the old key
      vi.resetModules();
      vi.stubEnv('USER_EMAIL_ENCRYPTION_KEY_FALLBACK', '');
      const newOnly = await import('@deeplib/data');

      for (const [i, id] of ids.entries()) {
        expect(
          newOnly.decryptUserEmail((await getUser(id)).encrypted_email),
        ).toBe(`user${i}@example.com`);
      }
      expect(
        newOnly.decryptUserEmail((await getUser(ids[0])).encrypted_new_email),
      ).toBe('next@example.com');

      vi.stubEnv('USER_EMAIL_ENCRYPTION_KEY_FALLBACK', OLD_KEY);
    });

    it('reports what no key can read, and leaves it alone', async () => {
      const broken = await createUser(oldEmails, 'a@example.com', {
        encrypted_email: randomBytes(64),
      });
      const fine = await createUser(oldEmails, 'b@example.com');
      const before = await getUser(broken);

      expect(await run(true)).toEqual({
        users: 2,
        outdated: 1,
        unreadable: [{ userId: broken, column: 'encrypted_email' }],
      });
      expect(await getUser(broken)).toEqual(before);
      expect(
        newEmails.reencryptUserEmail((await getUser(fine)).encrypted_email),
      ).toBeNull();
    });

    it('refuses incomplete or wrong keys', () => {
      const check = (current?: string, fallback?: string) => () =>
        rotation.checkRotationKeys({
          USER_EMAIL_ENCRYPTION_KEY: current,
          USER_EMAIL_ENCRYPTION_KEY_FALLBACK: fallback,
        } as any);

      expect(check(NEW_KEY)).toThrow();
      expect(check(NEW_KEY, NEW_KEY)).toThrow();
      expect(check(NEW_KEY, 'c2hvcnQ=')).toThrow();
      expect(check(NEW_KEY, OLD_KEY)).not.toThrow();
    });
  });

  describe('web-only notice', () => {
    let sentLogPath: string;

    beforeEach(() => {
      sentLogPath = path.join(directory, `${newId()}.log`);
    });

    const sendTo = (send: any, limit = 100) =>
      notice.sendWebOnlyNotice({
        knex,
        sentLogPath,
        limit,
        delayMs: 0,
        send,
      });

    const recipientsOf = (send: any) =>
      send.mock.calls.map(([mail]: any) => mail.to);

    it('goes to verified, real users, the recently active first', async () => {
      await createUser(newEmails, 'quiet@example.com');
      const active = await createUser(oldEmails, 'active@example.com');
      await createUser(newEmails, 'unverified@example.com', {
        email_verified: false,
      });
      // A test identity has no mailbox: mailing it would bounce
      await createUser(newEmails, 'canary@deepnotes.invalid', {
        is_canary: true,
      });

      const deviceId = newId();

      await knex('devices').insert({
        id: deviceId,
        user_id: active,
        hash: Buffer.alloc(1),
      });
      await knex('sessions').insert({
        id: newId(),
        user_id: active,
        device_id: deviceId,
        expiration_date: new Date(),
        encryption_key: Buffer.alloc(1),
        refresh_code: newId(),
      });

      const send = vi.fn();

      expect(await sendTo(send)).toMatchObject({ sent: 2, remaining: 0 });
      // One address per mail, so nobody sees anyone else's
      expect(recipientsOf(send)).toEqual([
        ['active@example.com'],
        ['quiet@example.com'],
      ]);
      // With a plain text version, as the design is made of tables
      expect(send.mock.calls[0][0].text).toContain('https://deepnotes.app');
    });

    it('respects the limit and never sends twice', async () => {
      for (let i = 0; i < 3; i++) {
        await createUser(newEmails, `user${i}@example.com`);
      }

      const send = vi.fn();

      expect(await sendTo(send, 2)).toMatchObject({ sent: 2, remaining: 1 });
      expect(await sendTo(send, 2)).toMatchObject({ sent: 1, remaining: 0 });
      expect(await sendTo(send, 2)).toMatchObject({ sent: 0, remaining: 0 });

      expect(new Set(recipientsOf(send).flat()).size).toBe(3);
      expect(readFileSync(sentLogPath, 'utf8')).not.toContain('@');
    });

    it('retries failures later and stops when all of them fail', async () => {
      for (let i = 0; i < 8; i++) {
        await createUser(newEmails, `user${i}@example.com`);
      }

      const refusing = vi.fn().mockRejectedValue(new Error('quota'));

      expect(await sendTo(refusing)).toMatchObject({
        sent: 0,
        failed: 5,
        remaining: 8,
        stoppedEarly: true,
      });

      const send = vi.fn();

      expect(await sendTo(send)).toMatchObject({ sent: 8, remaining: 0 });
    });
  });
});
