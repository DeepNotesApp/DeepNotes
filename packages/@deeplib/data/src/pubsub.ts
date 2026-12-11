/* eslint-disable @typescript-eslint/no-explicit-any -- reaches into what the library does not type */
import type { PostgresPubSubOptions } from '@stdlib/data';
import { PostgresPubSub } from '@stdlib/data';
import type { SqlRunner } from '@stdlib/db';
import { Client } from 'pg';

import { getKnexConfig } from './postgres';
import { modelSqlRunner } from './sql';

/**
 * Messaging between services, over Postgres. Sending runs on `run`. Listening
 * needs a direct connection (no transaction pooler): set `POSTGRES_DIRECT_URL`
 * when `POSTGRES_URL` points at a pooler. It is only opened on the first
 * subscription.
 */
export function createPubSub(
  run: SqlRunner = modelSqlRunner,
  options?: PostgresPubSubOptions,
) {
  return new PostgresPubSub(
    run,
    () => {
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
    },
    options,
  );
}
