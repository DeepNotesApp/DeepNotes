// Needs a throwaway Postgres: run it with scripts/test-integration.sh
//
// An account made by the account CLI must be one the site can be used with: the
// server's own sign-in takes its password and hands back keys that open. And the
// CLI must reach no account but its test identities.
import { cipherContext } from '@deeplib/misc';
import { createPrivateKeyring, createSymmetricKeyring } from '@stdlib/crypto';
import { unpack } from 'msgpackr';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { createUser, stubSecrets } from '../../app-server/test/support/world';

const enabled = process.env.INTEGRATION_TESTS === 'true';

if (enabled) {
  stubSecrets();
  // Vitest itself sets DEV, which would turn the cookies' `secure` off
  vi.stubEnv('DEV', '');
}

describe.skipIf(!enabled)('the account CLI', () => {
  let knex: any;
  let dataAbstraction: any;
  let accounts: typeof import('../account/accounts');
  let browser: typeof import('../account/browser');
  let data: typeof import('@deeplib/data');
  let login: typeof import('../../app-server/src/trpc/api/sessions/login').login;

  const email = 'canary-spec@deepnotes.invalid';
  const password = 'a-long-enough-test-password';

  beforeAll(async () => {
    const support = await import(
      '../../../packages/@deeplib/data/test/support/data'
    );

    knex = support.getKnex();
    dataAbstraction = support.dataAbstraction();
    accounts = await import('../account/accounts');
    browser = await import('../account/browser');
    data = await import('@deeplib/data');
    ({ login } = await import('../../app-server/src/trpc/api/sessions/login'));
  });

  afterAll(async () => {
    await knex?.destroy();
  });

  /** The server's sign-in, with what the sign-in form derives */
  async function signIn() {
    const derived = await browser.browserUserValues(email, password);

    const session = await login({
      ctx: {
        req: {
          headers: { 'user-agent': 'spec' },
          cookies: {},
          socket: { remoteAddress: '203.0.113.9' },
          trustedClientIp: '203.0.113.9',
        },
        res: { setCookie: vi.fn(), clearCookie: vi.fn() },
        rateLimits: new data.PostgresRateLimitStore(data.modelSqlRunner),
        dataAbstraction,
      },
      input: { email, loginHash: derived.loginHash, rememberSession: false },
    } as any);

    return { session, masterKey: derived.masterKey };
  }

  it('makes an account that signs in and whose keys open', async () => {
    const { userId } = await accounts.createAccount(dataAbstraction, {
      email,
      password,
    });

    const row = await knex('users').where('id', userId).first();

    expect(row).toMatchObject({ email_verified: true, is_canary: true });

    const { session, masterKey } = await signIn();

    // As the client's `login` opens them
    createPrivateKeyring(session.encryptedPrivateKeyring).unwrapSymmetric(
      masterKey,
      {
        associatedData: cipherContext('UserPrivateKeyring', { userId }),
      },
    );
    const symmetricKeyring = createSymmetricKeyring(
      session.encryptedSymmetricKeyring,
    ).unwrapSymmetric(masterKey, {
      associatedData: cipherContext('UserSymmetricKeyring', { userId }),
    });

    expect(
      unpack(
        symmetricKeyring.decrypt(row.encrypted_default_note, {
          padding: true,
          associatedData: cipherContext('UserDefaultNote', { userId }),
        }),
      ),
    ).toHaveProperty('root');

    expect(await accounts.passwordSignsIn(email, password)).toBe(true);
    expect(await accounts.passwordSignsIn(email, `${password}x`)).toBe(false);
  });

  it('counts it as a test identity, not as a person', async () => {
    const usage = await data.readUsage(knex);

    expect(usage.canary).toBe(1);
    expect(usage.people).toEqual([]);
  });

  it('refuses a taken address, one that can receive mail and a short password', async () => {
    for (const input of [
      { email, password },
      { email: 'someone@gmail.com', password },
      { email: 'not an address@deepnotes.invalid', password },
      { email: 'other@deepnotes.invalid', password: 'short' },
    ]) {
      await expect(
        accounts.createAccount(dataAbstraction, input),
        input.email,
      ).rejects.toThrow(accounts.Refused);
    }

    expect(await knex('users').count('* as n')).toEqual([{ n: '1' }]);
  });

  it('does not reach an account that is not flagged, whatever its address', async () => {
    const person = await createUser(knex);
    const address = 'person@example.com';

    await knex('users')
      .where('id', person.id)
      .update({
        email_verified: true,
        email_hash: Buffer.from(data.hashUserEmail(address)),
        encrypted_email: Buffer.from(data.encryptUserEmail(address)),
      });

    for (const action of [
      () => accounts.findAccount(address),
      () => accounts.signOut(dataAbstraction, address),
      () => accounts.deleteAccount(dataAbstraction, address),
    ]) {
      await expect(action()).rejects.toThrow('not flagged');
    }

    await knex('users').where('id', person.id).delete();
  });

  it('refuses keys that do not read the accounts of the database', async () => {
    // Nothing but test identities yet: nothing to try them on
    expect(await accounts.databaseProblem(knex)).toBeNull();

    const person = await createUser(knex);

    await knex('users').where('id', person.id).update({ email_verified: true });

    expect(await accounts.databaseProblem(knex)).toMatch('keys');

    await knex('users').where('id', person.id).delete();
  });

  it('signs it out and deletes it with its data', async () => {
    const live = () =>
      knex('sessions').whereNot('invalidated', true).count('* as n');

    expect(await live()).not.toEqual([{ n: '0' }]);
    await accounts.signOut(dataAbstraction, email);
    expect(await live()).toEqual([{ n: '0' }]);

    await accounts.deleteAccount(dataAbstraction, email);

    for (const table of ['users', 'group_members', 'sessions']) {
      expect(await knex(table).count('* as n'), table).toEqual([{ n: '0' }]);
    }

    expect(await accounts.listAccounts()).toEqual([]);
  });
});
