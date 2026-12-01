// Needs a throwaway KeyDB: run it with scripts/test-integration.sh
import { randomBytes } from 'crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const enabled = process.env.INTEGRATION_TESTS === 'true';

describe.skipIf(!enabled)('rate limit', () => {
  let redis: any;
  let consumeRateLimit: typeof import('../src/rate-limit').consumeRateLimit;

  const newKey = () => `test-limit:${randomBytes(8).toString('hex')}`;

  beforeAll(async () => {
    redis = (await import('../src/redis')).createRedisInstance();
    consumeRateLimit = (await import('../src/rate-limit')).consumeRateLimit;
  });

  afterAll(async () => {
    await redis?.quit();
  });

  it('allows up to the limit and then refuses', async () => {
    const key = newKey();

    expect(await consumeRateLimit(redis, key, 3, 60)).toBe(true);
    expect(await consumeRateLimit(redis, key, 3, 60)).toBe(true);
    expect(await consumeRateLimit(redis, key, 3, 60)).toBe(true);
    expect(await consumeRateLimit(redis, key, 3, 60)).toBe(false);
    expect(await consumeRateLimit(redis, key, 3, 60)).toBe(false);
  });

  it('counts each key on its own', async () => {
    const [a, b] = [newKey(), newKey()];

    expect(await consumeRateLimit(redis, a, 1, 60)).toBe(true);
    expect(await consumeRateLimit(redis, a, 1, 60)).toBe(false);
    expect(await consumeRateLimit(redis, b, 1, 60)).toBe(true);
  });

  it('starts over when the window ends', async () => {
    const key = newKey();

    expect(await consumeRateLimit(redis, key, 1, 1)).toBe(true);
    expect(await consumeRateLimit(redis, key, 1, 1)).toBe(false);

    await new Promise((resolve) => setTimeout(resolve, 1200));

    expect(await consumeRateLimit(redis, key, 1, 1)).toBe(true);
  });

  it('repairs a counter that lost its expiration', async () => {
    const key = newKey();

    await consumeRateLimit(redis, key, 5, 60);
    await redis.persist(key);
    await consumeRateLimit(redis, key, 5, 60);

    expect(await redis.ttl(key)).toBeGreaterThan(0);
  });
});
