// Needs a throwaway Postgres: run it with scripts/test-integration.sh
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const enabled = process.env.INTEGRATION_TESTS === 'true';

describe.skipIf(!enabled)('email look-up limit', () => {
  let knex: any;
  let limit: typeof import('../src/lookup-limit');
  let store: import('@deeplib/data').RateLimitStore;

  beforeAll(async () => {
    const { getKnex } = await import('./support/data');
    const { modelSqlRunner, PostgresRateLimitStore } = await import(
      '@deeplib/data'
    );

    knex = getKnex();
    limit = await import('../src/lookup-limit');
    store = new PostgresRateLimitStore(modelSqlRunner);
  });

  afterAll(async () => {
    await knex?.destroy();
  });

  it('allows the limit, then refuses, per user', async () => {
    for (let i = 0; i < limit.EMAIL_LOOKUP_LIMIT; i++) {
      expect(await limit.allowEmailLookup(store, 'user-a')).toBe(true);
    }

    expect(await limit.allowEmailLookup(store, 'user-a')).toBe(false);
    expect(await limit.allowEmailLookup(store, 'user-a')).toBe(false);

    expect(await limit.allowEmailLookup(store, 'user-b')).toBe(true);
  });

  it('counts in a window that ends', async () => {
    await limit.allowEmailLookup(store, 'user-c');

    const { ttlSeconds } = await store.peek('email-lookups:user-c');

    expect(ttlSeconds).toBeGreaterThan(0);
    expect(ttlSeconds).toBeLessThanOrEqual(limit.EMAIL_LOOKUP_WINDOW_SECONDS);
  });
});
