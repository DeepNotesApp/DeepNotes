import Knex from 'knex';
import { describe, expect, it } from 'vitest';

import { getKnexConfig } from '../src/postgres';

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
