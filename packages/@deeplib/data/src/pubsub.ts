/* eslint-disable @typescript-eslint/no-explicit-any -- reaches into what the library does not type */
import type { SqlRunner } from '@stdlib/data';
import { PostgresPubSub, RedisPubSub } from '@stdlib/data';
import type Redis from 'ioredis';
import type { Cluster } from 'ioredis';
import { Client } from 'pg';

import { getKnexConfig } from './postgres';

/**
 * `PUBSUB_BACKEND=redis` (default) or `postgres`. Callers pass lazy
 * dependencies so that the unused one is never connected.
 *
 * Postgres listening needs a direct connection (no transaction pooler): set
 * `POSTGRES_DIRECT_URL` when `POSTGRES_URL` points at a pooler.
 */
export function createPubSub(deps: {
  publisher: () => Redis | Cluster;
  subscriber: () => Redis | Cluster;
  sql: SqlRunner;
}) {
  if (process.env.PUBSUB_BACKEND !== 'postgres') {
    return new RedisPubSub(deps.publisher(), deps.subscriber());
  }

  return new PostgresPubSub(deps.sql, () => {
    const config = getKnexConfig();

    const connection = process.env.POSTGRES_DIRECT_URL
      ? {
          connectionString: process.env.POSTGRES_DIRECT_URL,
          ssl: (config.connection as any).ssl,
        }
      : config.connection;

    // A dedicated connection must notice a dead network
    return new Client({
      ...(connection as any),
      keepAlive: true,
    }) as any;
  });
}
