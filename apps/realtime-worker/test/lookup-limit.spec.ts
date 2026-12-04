// Needs a throwaway KeyDB: run it with scripts/test-integration.sh
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const enabled = process.env.INTEGRATION_TESTS === 'true';

describe.skipIf(!enabled)('email look-up limit', () => {
  let redis: any;
  let limit: typeof import('../src/lookup-limit');
  let store: import('@deeplib/data').RateLimitStore;

  beforeAll(async () => {
    redis = (await import('./support/data')).getRedis();
    limit = await import('../src/lookup-limit');
    store = new (await import('@deeplib/data')).RedisRateLimitStore(
      () => redis,
    );
  });

  afterAll(async () => {
    await redis?.quit();
  });

  it('allows the limit, then refuses, per user', async () => {
    for (let i = 0; i < limit.EMAIL_LOOKUP_LIMIT; i++) {
      expect(await limit.allowEmailLookup(store, 'user-a')).toBe(true);
    }

    expect(await limit.allowEmailLookup(store, 'user-a')).toBe(false);
    expect(await limit.allowEmailLookup(store, 'user-a')).toBe(false);

    expect(await limit.allowEmailLookup(store, 'user-b')).toBe(true);
  });

  it('expires the counter so it cannot stay stuck', async () => {
    await limit.allowEmailLookup(store, 'user-c');

    const ttl = await redis.ttl('email-lookups:user-c');

    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(limit.EMAIL_LOOKUP_WINDOW_SECONDS);

    // A counter that lost its expiration is repaired on the next look-up
    await redis.persist('email-lookups:user-c');
    await limit.allowEmailLookup(store, 'user-c');

    expect(await redis.ttl('email-lookups:user-c')).toBeGreaterThan(0);
  });
});
