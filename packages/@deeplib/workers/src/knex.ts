/* eslint-disable @typescript-eslint/no-explicit-any -- reaches into what the library does not type */
import { getKnexConfig } from '@deeplib/data';
import { AsyncLocalStorage } from 'async_hooks';
import type { Knex as KnexType } from 'knex';
import Knex from 'knex';
import Client_PG from 'knex/lib/dialects/postgres';
import { Model } from 'objection';
import pg from 'pg';

// Knex loads its driver with a dynamic `require`, which a bundler can't follow
class WorkerPgClient extends (Client_PG as any) {
  _driver() {
    return pg;
  }
}

// A connection belongs to the request or Durable Object that opened it:
// Workers refuse to let another one use it. Objection binds its models to one
// Knex for the whole process, which would hand a connection from one Durable
// Object to the next. So the Knex of the running code is kept per async flow,
// and `Model.knex()` answers with it.
const current = new AsyncLocalStorage<KnexType>();

const originalKnex = (Model as any).knex;

(Model as any).knex = function (this: unknown, ...args: unknown[]) {
  if (args.length === 0) {
    const knex = current.getStore();

    if (knex != null) {
      return knex;
    }
  }

  return originalKnex.apply(this, args);
};

/**
 * Opens a pool. Close it with `knex.destroy()` when nobody needs it.
 *
 * With a Hyperdrive `connectionString` the pool talks to Hyperdrive, which keeps
 * the (few) connections to the database and speaks TLS to it itself. Without
 * one it connects to the database directly, as `POSTGRES_*` say.
 */
export function createWorkerKnex(options: { hyperdrive?: string } = {}) {
  const config = getKnexConfig();

  if (options.hyperdrive != null) {
    (config as any).connection = {
      connectionString: options.hyperdrive,
      ssl: false,
    };
  }

  return Knex({ ...config, client: WorkerPgClient } as any);
}

/** Everything `fn` does, however deep, uses this Knex */
export function withKnex<T>(knex: KnexType, fn: () => T) {
  return current.run(knex, fn);
}
