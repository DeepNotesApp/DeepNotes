// Needs a throwaway KeyDB or Valkey: run it with scripts/test-integration.sh
import { randomBytes } from 'crypto';
import Redis from 'ioredis';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { DataAbstraction, RedisPubSub } from '../src';

const enabled = process.env.INTEGRATION_TESTS === 'true';

describe.skipIf(!enabled)('DATA_CACHE_BACKEND', () => {
  let redis: Redis;
  let sub: Redis;
  let dataAbstraction: DataAbstraction;

  let databaseReads = 0;
  let databaseDown = false;

  const suffix = randomBytes(8).toString('hex');
  const key = `thing:${suffix}`;

  beforeAll(() => {
    const [host, port] = process.env.KEYDB_HOSTS!.split(':');
    const options = {
      host,
      port: Number(port),
      password: process.env.KEYDB_PASSWORD,
    };

    redis = new Redis(options);
    sub = new Redis(options);

    dataAbstraction = new DataAbstraction(
      {
        thing: {
          model: async () => class {},
          get: async () => {
            databaseReads++;

            if (databaseDown) {
              throw new Error('database is down');
            }

            return { name: 'from the database' };
          },
          fields: {
            name: { columns: ['name'], get: ({ model }: any) => model?.name },
          },
        },
      } as any,
      redis,
      new RedisPubSub(redis, sub),
    );
  });

  afterEach(async () => {
    delete process.env.DATA_CACHE_BACKEND;

    databaseReads = 0;
    databaseDown = false;

    await redis.del(key);
  });

  afterAll(async () => {
    await Promise.all([redis.quit(), sub.quit()]);
  });

  it('keeps values in Redis by default', async () => {
    await dataAbstraction.hget('thing', suffix, 'name');
    await dataAbstraction.hget('thing', suffix, 'name');

    expect(databaseReads).toBe(1);
    await expect(redis.hexists(key, 'name')).resolves.toBe(1);
  });

  it('reads from the database and leaves Redis empty when "none"', async () => {
    process.env.DATA_CACHE_BACKEND = 'none';

    await expect(dataAbstraction.hget('thing', suffix, 'name')).resolves.toBe(
      'from the database',
    );
    await dataAbstraction.hget('thing', suffix, 'name');

    expect(databaseReads).toBe(2);
    await expect(redis.exists(key)).resolves.toBe(0);
  });

  it('does not create Redis keys when writing, when "none"', async () => {
    process.env.DATA_CACHE_BACKEND = 'none';

    await dataAbstraction.hmset(
      'thing',
      suffix,
      { name: 'new' },
      { cacheOnly: true },
    );

    await expect(redis.exists(key)).resolves.toBe(0);
  });

  it('does not remember a value that could not be read', async () => {
    databaseDown = true;

    await dataAbstraction.hget('thing', suffix, 'name');

    await expect(redis.exists(key)).resolves.toBe(0);

    databaseDown = false;

    await expect(dataAbstraction.hget('thing', suffix, 'name')).resolves.toBe(
      'from the database',
    );
  });
});
