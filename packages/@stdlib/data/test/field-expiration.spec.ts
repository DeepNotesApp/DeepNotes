// Needs a throwaway KeyDB or Valkey: run it with scripts/test-integration.sh
import { randomBytes } from 'crypto';
import Redis from 'ioredis';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { DataAbstraction, DEFAULT_REMOTE_TTL, RedisPubSub } from '../src';

const enabled = process.env.INTEGRATION_TESTS === 'true';

describe.skipIf(!enabled)('cached hash fields', () => {
  let redis: Redis;
  let sub: Redis;
  let dataAbstraction: DataAbstraction;

  const suffix = randomBytes(8).toString('hex');
  const key = `thing:${suffix}`;

  /** Seconds left before a single field expires, on either server */
  async function fieldTtl(field: string): Promise<number> {
    try {
      const [ttl] = (await redis.call('httl', key, 'FIELDS', 1, field)) as any;
      return ttl;
    } catch (error) {
      // KeyDB
      return (await redis.call('ttl', key, field)) as number;
    }
  }

  const expectWeekLeft = async () => {
    const ttl = await fieldTtl('name');
    expect(ttl).toBeGreaterThan(DEFAULT_REMOTE_TTL - 60);
    expect(ttl).toBeLessThanOrEqual(DEFAULT_REMOTE_TTL);
  };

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
          get: async () => ({ name: 'from the database' }),
          fields: {
            name: { columns: ['name'], get: ({ model }: any) => model?.name },
          },
        },
      } as any,
      redis,
      new RedisPubSub(redis, sub),
    );
  });

  afterAll(async () => {
    await redis.del(key);
    await Promise.all([redis.quit(), sub.quit()]);
  });

  it('expire one week after they were last read', async () => {
    await expect(dataAbstraction.hget('thing', suffix, 'name')).resolves.toBe(
      'from the database',
    );

    await expectWeekLeft();
  });

  it('still expire after being overwritten', async () => {
    await dataAbstraction.hmset(
      'thing',
      suffix,
      { name: 'new' },
      { cacheOnly: true },
    );

    await expect(dataAbstraction.hget('thing', suffix, 'name')).resolves.toBe(
      'new',
    );
    await expectWeekLeft();

    // Without the read, which would renew the expiration anyway
    await dataAbstraction.hmset(
      'thing',
      suffix,
      { name: 'newer' },
      { cacheOnly: true },
    );
    await expectWeekLeft();
  });

  it('are not created by writes', async () => {
    await dataAbstraction.hmset('thing', suffix, { other: 'value' } as any, {
      cacheOnly: true,
    });

    await expect(redis.hexists(key, 'other')).resolves.toBe(0);
  });
});
