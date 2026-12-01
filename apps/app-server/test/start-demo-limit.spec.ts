import { describe, expect, it, vi } from 'vitest';

const IP = '203.0.113.7';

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

describe('starting a demo', () => {
  async function run(count: number) {
    const incr = vi.fn(async () => count);
    const ctx = {
      redis: { incr, ttl: vi.fn(async () => 100), expire: vi.fn() },
      req: { headers: {}, socket: { remoteAddress: IP } },
    };

    const { startDemo, DEMO_ACCOUNTS_PER_IP } = await import(
      '../src/trpc/api/sessions/start-demo'
    );

    return {
      limit: DEMO_ACCOUNTS_PER_IP,
      incr,
      result: startDemo({ ctx, input: {} } as any),
    };
  }

  it('is refused before anything is created once the address is over its limit', async () => {
    const { limit, incr, result } = await run(21);

    expect(limit).toBe(20);
    await expect(result).rejects.toMatchObject({ code: 'TOO_MANY_REQUESTS' });
    expect(incr).toHaveBeenCalledWith(`demo-accounts:${IP}`);
  });
});
