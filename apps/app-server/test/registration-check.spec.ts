// Registering mails whatever address it is given, so when there is a bot check
// nothing may happen before it has passed
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Importing the procedure loads modules that read their secrets right away
const secret = (fill: number) => Buffer.alloc(32, fill).toString('base64');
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

const transaction = vi.fn(async () => 'code');
const siteverify = vi.fn();

async function register(turnstileToken?: string) {
  const { register } = await import('../src/trpc/api/users/account/register');

  return register({
    ctx: {
      req: { headers: {}, socket: { remoteAddress: '203.0.113.9' } },
      rateLimits: { hit: async () => 1 },
      dataAbstraction: { transaction },
    },
    input: { email: 'a@example.com', turnstileToken },
  } as any);
}

describe('registering behind the bot check', () => {
  beforeEach(() => {
    transaction.mockClear();
    siteverify.mockReset();
    vi.stubGlobal('fetch', siteverify);
    vi.stubEnv('SEND_EMAILS', 'true');
    vi.stubEnv('TURNSTILE_SECRET_KEY', 'secret');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.stubEnv('TURNSTILE_SECRET_KEY', '');
  });

  it('refuses a request without a token, or with one Cloudflare rejects', async () => {
    await expect(register()).rejects.toMatchObject({ code: 'BAD_REQUEST' });

    siteverify.mockResolvedValue(Response.json({ success: false }));

    await expect(register('forged')).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    });
    expect(transaction).not.toHaveBeenCalled();
  });

  it('stops too when Cloudflare cannot be asked', async () => {
    siteverify.mockRejectedValue(new Error('offline'));

    await expect(register('token')).rejects.toMatchObject({
      code: 'INTERNAL_SERVER_ERROR',
    });
    expect(transaction).not.toHaveBeenCalled();
  });

  it('goes on with a passed check, or where there is none', async () => {
    siteverify.mockResolvedValue(Response.json({ success: true }));

    await register('token');

    vi.stubEnv('TURNSTILE_SECRET_KEY', '');

    await register();

    expect(transaction).toHaveBeenCalledTimes(2);
    expect(siteverify).toHaveBeenCalledTimes(1);
  });
});
