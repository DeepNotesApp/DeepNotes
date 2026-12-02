import Knex from 'knex';
import { describe, expect, it } from 'vitest';

import { getKnexConfig } from '../src/postgres';
import { createRedisInstance } from '../src/redis';

const enabled = process.env.INTEGRATION_TESTS === 'true';

describe('Postgres connection settings', () => {
  it('uses the separate variables without a URL', () => {
    const config = getKnexConfig({
      POSTGRES_HOST: 'db',
      POSTGRES_PORT: '5433',
      POSTGRES_USER: 'u',
      POSTGRES_PASSWORD: 'p',
      POSTGRES_DATABASE: 'd',
      POSTGRES_SSL: 'false',
    });

    expect(config.connection).toEqual({
      host: 'db',
      port: 5433,
      user: 'u',
      password: 'p',
      database: 'd',
      ssl: false,
    });
    expect(config.pool.max).toBe(10);
  });

  it('prefers POSTGRES_URL, keeping verified TLS on by default', () => {
    const config = getKnexConfig({
      POSTGRES_URL: 'postgres://u:p@host/d',
      POSTGRES_HOST: 'ignored',
      POSTGRES_POOL_MAX: '3',
    });

    expect(config.connection).toEqual({
      connectionString: 'postgres://u:p@host/d',
      ssl: true,
    });
    expect(config.pool.max).toBe(3);
  });

  it('falls back to 10 connections for a bad pool size', () => {
    expect(getKnexConfig({ POSTGRES_POOL_MAX: 'lots' }).pool.max).toBe(10);
  });
});

describe.skipIf(!enabled)('REDIS_URL', () => {
  it('connects with a URL alone', async () => {
    const { KEYDB_HOSTS, KEYDB_PASSWORD, REDIS_URL } = process.env;
    const [host, port] = KEYDB_HOSTS!.split(':');

    delete process.env.KEYDB_HOSTS;
    delete process.env.KEYDB_PASSWORD;
    process.env.REDIS_URL = `redis://:${KEYDB_PASSWORD}@${host}:${port}`;

    const redis = createRedisInstance();

    try {
      expect(await redis.ping()).toBe('PONG');
    } finally {
      await redis.quit();
      Object.assign(process.env, { KEYDB_HOSTS, KEYDB_PASSWORD });
      if (REDIS_URL == null) delete process.env.REDIS_URL;
    }
  });
});

describe.skipIf(!enabled)('POSTGRES_URL', () => {
  it('connects with a URL alone', async () => {
    const { POSTGRES_HOST, POSTGRES_PORT, POSTGRES_USER, POSTGRES_PASSWORD } =
      process.env;
    const knex = Knex(
      getKnexConfig({
        POSTGRES_URL: `postgres://${POSTGRES_USER}:${POSTGRES_PASSWORD}@${POSTGRES_HOST}:${POSTGRES_PORT}/deepnotes`,
        POSTGRES_SSL: 'false',
        POSTGRES_POOL_MAX: '2',
      }) as any,
    );

    try {
      expect((await knex.raw('select 1 as one')).rows).toEqual([{ one: 1 }]);
    } finally {
      await knex.destroy();
    }
  });
});
