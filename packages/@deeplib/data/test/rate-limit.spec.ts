// Needs a throwaway KeyDB and Postgres: run it with scripts/test-integration.sh
import { randomBytes } from 'crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { RateLimitStore } from '../src/rate-limit';

const enabled = process.env.INTEGRATION_TESTS === 'true';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe.skipIf(!enabled)('rate limit', () => {
  let redis: any;
  let knex: any;
  let mod: typeof import('../src/rate-limit');

  const newKey = () => `test-limit:${randomBytes(8).toString('hex')}`;

  beforeAll(async () => {
    mod = await import('../src/rate-limit');
    redis = (await import('../src/redis')).createRedisInstance();

    const { getKnexConfig } = await import('../src/postgres');
    knex = (await import('knex')).default(getKnexConfig());
  });

  afterAll(async () => {
    await redis?.quit();
    await knex?.destroy();
  });

  const backends: [string, () => RateLimitStore][] = [
    ['redis', () => new mod.RedisRateLimitStore(() => redis)],
    ['postgres', () => new mod.PostgresRateLimitStore(mod.knexSqlRunner(knex))],
  ];

  describe.each(backends)('%s', (_name, create) => {
    it('allows up to the limit and then refuses', async () => {
      const store = create();
      const key = newKey();

      expect(await mod.consumeRateLimit(store, key, 3, 60)).toBe(true);
      expect(await mod.consumeRateLimit(store, key, 3, 60)).toBe(true);
      expect(await mod.consumeRateLimit(store, key, 3, 60)).toBe(true);
      expect(await mod.consumeRateLimit(store, key, 3, 60)).toBe(false);
      expect(await mod.consumeRateLimit(store, key, 3, 60)).toBe(false);
    });

    it('counts each key on its own', async () => {
      const store = create();
      const [a, b] = [newKey(), newKey()];

      expect(await mod.consumeRateLimit(store, a, 1, 60)).toBe(true);
      expect(await mod.consumeRateLimit(store, a, 1, 60)).toBe(false);
      expect(await mod.consumeRateLimit(store, b, 1, 60)).toBe(true);
    });

    it('does not lose hits that arrive together', async () => {
      const store = create();
      const key = newKey();

      const counts = await Promise.all(
        Array.from({ length: 20 }, () => store.hit(key, 60)),
      );

      expect([...counts].sort((x, y) => x - y)).toEqual(
        Array.from({ length: 20 }, (_, i) => i + 1),
      );
    });

    it('starts over when the window ends', async () => {
      const store = create();
      const key = newKey();

      expect(await mod.consumeRateLimit(store, key, 1, 1)).toBe(true);
      expect(await mod.consumeRateLimit(store, key, 1, 1)).toBe(false);

      await sleep(1300);

      expect(await mod.consumeRateLimit(store, key, 1, 1)).toBe(true);
    });

    it('keeps the first window unless asked to refresh', async () => {
      const store = create();
      const [fixed, sliding] = [newKey(), newKey()];

      await store.hit(fixed, 10);
      await store.hit(sliding, 10, true);
      await sleep(1100);
      await store.hit(fixed, 100);
      await store.hit(sliding, 100, true);

      expect((await store.peek(fixed)).ttlSeconds).toBeLessThanOrEqual(9);
      expect((await store.peek(sliding)).ttlSeconds).toBeGreaterThan(90);
    });

    it('reports the count and time left, and clears', async () => {
      const store = create();
      const key = newKey();

      expect(await store.peek(key)).toEqual({ count: 0, ttlSeconds: 0 });

      await store.hit(key, 60);
      await store.hit(key, 60);

      const { count, ttlSeconds } = await store.peek(key);
      expect(count).toBe(2);
      expect(ttlSeconds).toBeGreaterThan(55);

      await store.clear(key);
      expect(await store.peek(key)).toEqual({ count: 0, ttlSeconds: 0 });
    });
  });

  it('repairs a redis counter that lost its expiration', async () => {
    const store = new mod.RedisRateLimitStore(() => redis);
    const key = newKey();

    await store.hit(key, 60);
    await redis.persist(key);
    await store.hit(key, 60);

    expect(await redis.ttl(key)).toBeGreaterThan(0);
  });
});
