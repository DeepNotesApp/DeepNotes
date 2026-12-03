import { getKnexConfig } from '@deeplib/data';
import Knex from 'knex';
// @ts-ignore: no types for the dialect file
import Client_PG from 'knex/lib/dialects/postgres';
import { Model } from 'objection';
import pg from 'pg';

// Knex loads its driver with a dynamic `require`, which a bundler can't follow
class WorkerPgClient extends (Client_PG as any) {
  _driver() {
    return pg;
  }
}

/**
 * Connects Objection to Postgres from inside a Worker. `pg` talks to the
 * database through the runtime's TCP sockets. Close it with `knex.destroy()`
 * before the request ends.
 */
export function initWorkerKnex() {
  const knex = Knex({ ...getKnexConfig(), client: WorkerPgClient } as any);

  Model.knex(knex as any);

  return knex;
}
