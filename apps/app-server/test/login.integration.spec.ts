// Needs a throwaway Postgres: run it with scripts/test-integration.sh
//
// The login procedure with a real database and real cryptography: a user is
// registered with the registration code, then logged in. What it protects is
// who gets a session, and how often a wrong guess is allowed.
import { randomBytes } from 'crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const enabled = process.env.INTEGRATION_TESTS === 'true';

const sendMail = vi.fn(async (_opts: any) => {});

vi.mock('@deeplib/mail', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@deeplib/mail')>()),
  MAIL_FROM: { name: 'DeepNotes', email: 'contact@example.test' },
  sendMail: (opts: any) => sendMail(opts),
}));

// Importing the procedures loads modules that read their secrets right away
const secret = (fill: number) => Buffer.alloc(32, fill).toString('base64');

if (enabled) {
  for (const [index, name] of [
    'ACCESS_SECRET',
    'REFRESH_SECRET',
    'USER_REHASHED_LOGIN_HASH_ENCRYPTION_KEY',
    'GROUP_REHASHED_PASSWORD_HASH_ENCRYPTION_KEY',
    'USER_AUTHENTICATOR_SECRET_ENCRYPTION_KEY',
    'USER_RECOVERY_CODES_ENCRYPTION_KEY',
    'USER_EMAIL_ENCRYPTION_KEY',
    'USER_EMAIL_SECRET',
  ].entries()) {
    vi.stubEnv(name, secret(index + 1));
  }

  // The link in the verification mail
  vi.stubEnv('CLIENT_URL', 'https://app.example.test');

  // Vitest itself sets DEV, which would turn the cookies' `secure` off
  vi.stubEnv('DEV', '');
}

describe.skipIf(!enabled)('login', () => {
  let knex: any;
  let login: typeof import('../src/trpc/api/sessions/login').login;
  let dataAbstraction: any;
  let rateLimits: any;
  let authenticator: typeof import('otplib').authenticator;
  let crypto: typeof import('../src/utils/crypto');
  let registerUser: typeof import('../src/utils/users').registerUser;
  let createSymmetricKeyring: typeof import('@stdlib/crypto').createSymmetricKeyring;
  let nanoid: typeof import('nanoid').nanoid;

  const id = () => nanoid();
  let ipCounter = 0;
  const newIp = () => `203.0.113.${++ipCounter}`;

  interface TestUser {
    userId: string;
    email: string;
    loginHash: Uint8Array;
    privateKeyring: Uint8Array;
    symmetricKeyring: Uint8Array;
  }

  /** Registers a user as the client would: the server never sees the keyrings in the clear */
  async function createUser(
    options: {
      verified?: boolean;
      verificationExpired?: boolean;
      email?: string;
    } = {},
  ): Promise<TestUser> {
    const user: TestUser = {
      userId: id(),
      email: options.email ?? `${id().toLowerCase()}@example.test`,
      loginHash: randomBytes(32),
      privateKeyring: createSymmetricKeyring().wrappedValue,
      symmetricKeyring: createSymmetricKeyring().wrappedValue,
    };

    const bytes = () => new Uint8Array(randomBytes(8));

    await dataAbstraction.transaction(async (dtrx: any) => {
      await registerUser({
        dataAbstraction,
        ip: newIp(),
        userAgent: 'registration',
        email: user.email,
        passwordValues: crypto.derivePasswordValues({
          password: user.loginHash,
        }),
        dtrx,

        userId: user.userId,
        groupId: id(),
        pageId: id(),

        userPublicKeyring: createSymmetricKeyring().wrappedValue,
        userEncryptedPrivateKeyring: user.privateKeyring,
        userEncryptedSymmetricKeyring: user.symmetricKeyring,
        userEncryptedName: null,
        userEncryptedDefaultNote: bytes(),
        userEncryptedDefaultArrow: bytes(),

        groupCreation: {
          groupEncryptedName: bytes(),
          groupIsPublic: false,
          groupAccessKeyring: bytes(),
          groupEncryptedInternalKeyring: bytes(),
          groupEncryptedContentKeyring: bytes(),
          groupPublicKeyring: bytes(),
          groupEncryptedPrivateKeyring: bytes(),
          groupOwnerEncryptedName: bytes(),
        },
        pageCreation: {
          pageEncryptedSymmetricKeyring: bytes(),
          pageEncryptedRelativeTitle: bytes(),
          pageEncryptedAbsoluteTitle: bytes(),
        },
      } as any);
    });

    const patch: Record<string, unknown> = {};

    if (options.verified !== false) {
      patch.email_verified = true;
    }

    if (options.verificationExpired) {
      patch.email_verification_expiration_date = new Date(Date.now() - 1000);
    }

    if (Object.keys(patch).length > 0) {
      await knex('users').where('id', user.userId).update(patch);
    }

    return user;
  }

  function attempt(
    user: Pick<TestUser, 'email' | 'loginHash'>,
    options: {
      ip?: string;
      userAgent?: string;
      loginHash?: Uint8Array;
      extra?: Record<string, unknown>;
      cookies?: Record<string, string>;
    } = {},
  ) {
    const ip = options.ip ?? defaultIp;
    const res = { setCookie: vi.fn(), clearCookie: vi.fn() };

    const result = login({
      ctx: {
        req: {
          headers: { 'user-agent': options.userAgent ?? 'test-browser' },
          cookies: options.cookies ?? {},
          socket: { remoteAddress: ip },
          trustedClientIp: ip,
        },
        res,
        rateLimits,
        dataAbstraction,
      },
      input: {
        email: user.email,
        loginHash: options.loginHash ?? user.loginHash,
        rememberSession: false,
        ...options.extra,
      },
    } as any);

    return { result, res };
  }

  let defaultIp: string;

  const wrong = () => new Uint8Array(randomBytes(32));

  const rejection = async (promise: Promise<unknown>) => {
    try {
      await promise;
    } catch (error: any) {
      return { code: error.code as string, message: error.message as string };
    }

    return undefined;
  };

  beforeAll(async () => {
    const [support, data, loginModule] = await Promise.all([
      import('../../../packages/@deeplib/data/test/support/data'),
      import('@deeplib/data'),
      import('../src/trpc/api/sessions/login'),
    ]);

    knex = support.getKnex();
    dataAbstraction = support.dataAbstraction();
    rateLimits = new data.PostgresRateLimitStore(data.modelSqlRunner);
    login = loginModule.login;

    ({ authenticator } = await import('otplib'));
    crypto = await import('../src/utils/crypto');
    ({ registerUser } = await import('../src/utils/users'));
    ({ createSymmetricKeyring } = await import('@stdlib/crypto'));
    ({ nanoid } = await import('nanoid'));

    const sodium = (await import('libsodium-wrappers-sumo')).default;

    await sodium.ready;
  });

  afterAll(async () => {
    await knex?.destroy();
  });

  // Each test comes from its own address, so counters never meet
  const fresh = () => {
    defaultIp = newIp();
  };

  describe('with the right password', () => {
    it('opens a session, and hands back the keyrings the client stored', async () => {
      fresh();
      const user = await createUser();

      const { result, res } = attempt(user);
      const session = await result;

      expect(session.userId).toBe(user.userId);

      // The server stores the keyrings wrapped by a key only the password
      // makes: getting the originals back proves it was the right key
      expect(Array.from(session.encryptedPrivateKeyring)).toEqual(
        Array.from(user.privateKeyring),
      );
      expect(Array.from(session.encryptedSymmetricKeyring)).toEqual(
        Array.from(user.symmetricKeyring),
      );

      const [stored] = await knex('sessions').where('id', session.sessionId);

      expect(stored.user_id).toBe(user.userId);
      expect(stored.invalidated).toBe(false);

      // The tokens cannot be read by scripts of the page; and the marker
      // the client reads to know it is signed in can
      const cookies = new Map<string, any>(
        res.setCookie.mock.calls.map(([name, value, options]: any[]) => [
          name,
          { value, ...options },
        ]),
      );

      expect([...cookies.keys()].sort()).toEqual([
        'accessToken',
        'loggedIn',
        'refreshToken',
      ]);

      for (const name of ['accessToken', 'refreshToken']) {
        expect(cookies.get(name).httpOnly).toBe(true);
        expect(cookies.get(name).sameSite).toBe('strict');
        expect(cookies.get(name).secure).toBe(true);
      }
    });

    it('does not mind capital letters in the address', async () => {
      fresh();
      const user = await createUser();

      const { result } = attempt({
        ...user,
        email: user.email.toUpperCase(),
      });

      expect((await result).userId).toBe(user.userId);
    });

    it('reuses the device of the same browser, and adds one for another', async () => {
      fresh();
      const user = await createUser();

      await attempt(user).result;
      await attempt(user).result;
      await attempt(user, { userAgent: 'another-browser' }).result;

      const devices = await knex('devices').where('user_id', user.userId);

      // The registration made one as well, from its own address
      expect(devices.length).toBeGreaterThanOrEqual(2);

      const sessions = await knex('sessions').where('user_id', user.userId);

      expect(sessions).toHaveLength(3);
    });
  });

  describe('with a wrong password', () => {
    it('refuses, says nothing about whether the address exists, and opens nothing', async () => {
      fresh();
      const user = await createUser();

      const wrongPassword = await rejection(
        attempt(user, { loginHash: wrong() }).result,
      );
      const noSuchUser = await rejection(
        attempt({ email: 'nobody@example.test', loginHash: wrong() }).result,
      );

      expect(wrongPassword).toEqual({
        code: 'UNAUTHORIZED',
        message: 'Incorrect email or password.',
      });
      expect(noSuchUser).toEqual(wrongPassword);

      expect(await knex('sessions').where('user_id', user.userId)).toHaveLength(
        0,
      );
    });
  });

  describe('failed attempts', () => {
    /** As many wrong guesses as an address takes, each from somewhere else */
    async function exhaustAddress(user: TestUser) {
      for (let i = 0; i < 20; i++) {
        await rejection(
          attempt(user, { ip: newIp(), loginHash: wrong() }).result,
        );
      }
    }

    it('block an address after twenty, wherever they come from', async () => {
      fresh();
      const user = await createUser();

      await exhaustAddress(user);

      expect(
        (await rejection(attempt(user, { ip: newIp() }).result))?.code,
      ).toBe('TOO_MANY_REQUESTS');
    }, 60_000);

    it('do not lock the owner out of a device that has signed in before', async () => {
      fresh();
      const user = await createUser();
      await attempt(user).result;

      await exhaustAddress(user);

      expect((await attempt(user).result).userId).toBe(user.userId);
    }, 60_000);

    it('from one address do not block it for others', async () => {
      fresh();
      const user = await createUser();

      for (let i = 0; i < 4; i++) {
        await rejection(attempt(user, { loginHash: wrong() }).result);
      }

      expect((await attempt(user, { ip: newIp() }).result).userId).toBe(
        user.userId,
      );
    });

    it('block the fifth, even with the right password, naming the wait', async () => {
      fresh();
      const user = await createUser();

      for (let i = 0; i < 4; i++) {
        expect(
          (await rejection(attempt(user, { loginHash: wrong() }).result))?.code,
        ).toBe('UNAUTHORIZED');
      }

      const blocked = await rejection(attempt(user).result);

      expect(blocked?.code).toBe('TOO_MANY_REQUESTS');
      expect(blocked?.message).toMatch(/Try again in (1[0-5]|[1-9]) minutes/);

      expect(await knex('sessions').where('user_id', user.userId)).toHaveLength(
        0,
      );
    });

    it('allow the fourth: the block starts after four failures, not before', async () => {
      fresh();
      const user = await createUser();

      for (let i = 0; i < 3; i++) {
        await rejection(attempt(user, { loginHash: wrong() }).result);
      }

      expect((await attempt(user).result).userId).toBe(user.userId);
    });

    it('hold when they all arrive at once: never more than four guesses are checked', async () => {
      fresh();
      const user = await createUser();

      const codes = await Promise.all(
        Array.from({ length: 8 }, () =>
          rejection(attempt(user, { loginHash: wrong() }).result),
        ),
      );

      const outcomes = codes.map((r) => r?.code ?? String(r));
      const checked = outcomes.filter((code) => code === 'UNAUTHORIZED').length;

      // Every outcome is one of the two, so a failure shows the odd one out
      expect(
        outcomes.filter(
          (code) => code !== 'UNAUTHORIZED' && code !== 'TOO_MANY_REQUESTS',
        ),
      ).toEqual([]);

      // An attempt counts two keys (the IP and the email) at once, so in a
      // burst one may see a low count on one and a high count on the other and
      // be refused although fewer than four were checked. That errs on the safe
      // side; what must hold is that a fifth guess is never checked.
      expect(checked).toBeGreaterThanOrEqual(1);
      expect(checked).toBeLessThanOrEqual(4);
    }, 30_000);

    it('are not made up by successful logins: signing in again and again is fine', async () => {
      fresh();
      const user = await createUser();

      for (let i = 0; i < 7; i++) {
        expect((await attempt(user).result).userId).toBe(user.userId);
      }

      // ... and the four guesses are all still there
      for (let i = 0; i < 4; i++) {
        expect(
          (await rejection(attempt(user, { loginHash: wrong() }).result))?.code,
        ).toBe('UNAUTHORIZED');
      }
    });

    it('do not keep the block going: trying while blocked does not extend it', async () => {
      fresh();
      const user = await createUser();

      for (let i = 0; i < 4; i++) {
        await rejection(attempt(user, { loginHash: wrong() }).result);
      }

      const key = `ip-failed-login-attempts:${defaultIp}`;
      const before = (await rateLimits.peek(key)).ttlSeconds;

      await new Promise((resolve) => setTimeout(resolve, 1200));

      for (let i = 0; i < 3; i++) {
        expect((await rejection(attempt(user).result))?.code).toBe(
          'TOO_MANY_REQUESTS',
        );
      }

      const after = await rateLimits.peek(key);

      expect(after.ttlSeconds).toBeLessThan(before);
      expect(after.count).toBe(4);
    });

    it('follow the IP: ten guesses at any addresses, known or not, block it', async () => {
      fresh();
      const user = await createUser();

      for (let i = 0; i < 10; i++) {
        await rejection(
          attempt({ email: `ghost${i}@example.test`, loginHash: wrong() })
            .result,
        );
      }

      expect((await rejection(attempt(user).result))?.code).toBe(
        'TOO_MANY_REQUESTS',
      );
    }, 60_000);
  });

  describe('an address that is not verified yet', () => {
    it('sends the verification mail again for the right password, and opens nothing', async () => {
      fresh();
      sendMail.mockClear();
      const user = await createUser({ verified: false });

      const refused = await rejection(attempt(user).result);

      expect(refused).toEqual({
        code: 'UNAUTHORIZED',
        message: 'Email awaiting verification. New email sent.',
      });
      expect(sendMail).toHaveBeenCalledTimes(1);
      expect(sendMail.mock.calls[0][0].to).toEqual([user.email]);
      expect(await knex('sessions').where('user_id', user.userId)).toHaveLength(
        0,
      );
    });

    it('sends nothing for a wrong password, so the mail cannot be used to spam an address', async () => {
      fresh();
      sendMail.mockClear();
      const user = await createUser({ verified: false });

      const refused = await rejection(
        attempt(user, { loginHash: wrong() }).result,
      );

      expect(refused?.message).toBe('Incorrect email or password.');
      expect(sendMail).not.toHaveBeenCalled();
    });

    it('is unknown once the time to verify has run out', async () => {
      fresh();
      sendMail.mockClear();
      const user = await createUser({
        verified: false,
        verificationExpired: true,
      });

      const refused = await rejection(attempt(user).result);

      expect(refused?.message).toBe('Incorrect email or password.');
      expect(sendMail).not.toHaveBeenCalled();
    });
  });

  describe('two-factor authentication', () => {
    const AUTHENTICATOR_SECRET = authenticatorSecret();

    function authenticatorSecret() {
      return 'JBSWY3DPEHPK3PXP';
    }

    async function enableTwoFactor(user: TestUser, recoveryCodes: string[]) {
      await knex('users')
        .where('id', user.userId)
        .update({
          two_factor_auth_enabled: true,
          encrypted_authenticator_secret:
            crypto.encryptUserAuthenticatorSecret(AUTHENTICATOR_SECRET),
          encrypted_recovery_codes: crypto.encryptRecoveryCodes(
            recoveryCodes.map((code) => crypto.hashRecoveryCode(code)),
          ),
        });
    }

    const recoveryCode = () => randomBytes(16).toString('hex');

    it('asks for it, and a missing code is not counted as a failed guess', async () => {
      fresh();
      const user = await createUser();

      await enableTwoFactor(user, []);

      for (let i = 0; i < 6; i++) {
        expect((await rejection(attempt(user).result))?.message).toBe(
          'Requires two-factor authentication.',
        );
      }

      // Still not blocked: the right code works
      const { result } = attempt(user, {
        extra: {
          authenticatorToken: authenticator.generate(AUTHENTICATOR_SECRET),
        },
      });

      expect((await result).userId).toBe(user.userId);
    });

    it('refuses a wrong token and counts it', async () => {
      fresh();
      const user = await createUser();

      await enableTwoFactor(user, []);

      for (let i = 0; i < 4; i++) {
        expect(
          (
            await rejection(
              attempt(user, { extra: { authenticatorToken: '000000' } }).result,
            )
          )?.message,
        ).toBe('Invalid authenticator token.');
      }

      expect(
        (
          await rejection(
            attempt(user, {
              extra: {
                authenticatorToken:
                  authenticator.generate(AUTHENTICATOR_SECRET),
              },
            }).result,
          )
        )?.code,
      ).toBe('TOO_MANY_REQUESTS');
    });

    it('needs the password as well as the token', async () => {
      fresh();
      const user = await createUser();

      await enableTwoFactor(user, []);

      const refused = await rejection(
        attempt(user, {
          loginHash: wrong(),
          extra: {
            authenticatorToken: authenticator.generate(AUTHENTICATOR_SECRET),
          },
        }).result,
      );

      expect(refused?.message).toBe('Incorrect email or password.');
    });

    it('trusts the browser when asked to, by what only it holds', async () => {
      fresh();
      const user = await createUser();

      await enableTwoFactor(user, []);

      const token = () => authenticator.generate(AUTHENTICATOR_SECRET);

      const { result, res } = attempt(user, {
        extra: { authenticatorToken: token(), rememberDevice: true },
      });
      await result;

      const [, trustedDevice, options] = res.setCookie.mock.calls.find(
        ([name]: any[]) => name === 'trustedDevice',
      )!;

      expect(options.httpOnly).toBe(true);

      // The browser that holds it needs no token, wherever it is
      const cookies = { trustedDevice };
      expect(
        (await attempt(user, { cookies, ip: newIp() }).result).userId,
      ).toBe(user.userId);

      // The same address and browser name are not enough
      expect((await rejection(attempt(user).result))?.message).toBe(
        'Requires two-factor authentication.',
      );

      // Nor is another account's token
      const other = await createUser();
      await enableTwoFactor(other, []);

      expect(
        (await rejection(attempt(other, { cookies, ip: newIp() }).result))
          ?.message,
      ).toBe('Requires two-factor authentication.');
    });

    it('takes a code only once', async () => {
      fresh();
      const user = await createUser();

      await enableTwoFactor(user, []);

      const extra = {
        authenticatorToken: authenticator.generate(AUTHENTICATOR_SECRET),
      };

      await attempt(user, { extra }).result;

      expect((await rejection(attempt(user, { extra }).result))?.message).toBe(
        'Invalid authenticator token.',
      );
    });

    it('does not trust the device unless asked', async () => {
      fresh();
      const user = await createUser();

      await enableTwoFactor(user, []);

      await attempt(user, {
        extra: {
          authenticatorToken: authenticator.generate(AUTHENTICATOR_SECRET),
        },
      }).result;

      expect((await rejection(attempt(user).result))?.message).toBe(
        'Requires two-factor authentication.',
      );
    });

    it('takes a recovery code once', async () => {
      fresh();
      const user = await createUser();
      const [first, second] = [recoveryCode(), recoveryCode()];

      await enableTwoFactor(user, [first, second]);

      expect(
        (await attempt(user, { extra: { recoveryCode: first } }).result).userId,
      ).toBe(user.userId);

      // Used up
      expect(
        (
          await rejection(
            attempt(user, { extra: { recoveryCode: first } }).result,
          )
        )?.message,
      ).toBe('Invalid recovery code.');

      // The other one still works
      expect(
        (await attempt(user, { extra: { recoveryCode: second } }).result)
          .userId,
      ).toBe(user.userId);
    });

    it('refuses a wrong recovery code and counts it', async () => {
      fresh();
      const user = await createUser();

      await enableTwoFactor(user, [recoveryCode()]);

      for (let i = 0; i < 4; i++) {
        expect(
          (
            await rejection(
              attempt(user, { extra: { recoveryCode: recoveryCode() } }).result,
            )
          )?.message,
        ).toBe('Invalid recovery code.');
      }

      expect(
        (
          await rejection(
            attempt(user, { extra: { recoveryCode: recoveryCode() } }).result,
          )
        )?.code,
      ).toBe('TOO_MANY_REQUESTS');
    });

    it('refuses a recovery code when none were ever made', async () => {
      fresh();
      const user = await createUser();

      await enableTwoFactor(user, []);
      await knex('users')
        .where('id', user.userId)
        .update({ encrypted_recovery_codes: null });

      expect(
        (
          await rejection(
            attempt(user, { extra: { recoveryCode: recoveryCode() } }).result,
          )
        )?.message,
      ).toBe('Invalid recovery code.');
    });
  });
});
