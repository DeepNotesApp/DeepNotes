import {
  createPubSub,
  dataHashes,
  PostgresRateLimitStore,
} from '@deeplib/data';
import { createWorkerKnex, withKnex } from '@deeplib/workers/knex';
import { DataAbstraction } from '@stdlib/data';
import { knexRunner } from '@stdlib/db';
import { PostgresLocker, usingLocks } from '@stdlib/locks';
import type { Services } from 'src/trpc/build-context';

/**
 * What one request uses to reach the database. Workers don't let a connection
 * outlive the request that opened it, so each request has its own, and
 * `close()` ends them once the response is made.
 */
export function createRequestServices() {
  const knex = createWorkerKnex();
  const sql = knexRunner(knex);
  const locker = new PostgresLocker(sql);

  const services: Services = {
    rateLimits: new PostgresRateLimitStore(sql),
    // A request tells the realtime servers what changed, but never listens
    dataAbstraction: new DataAbstraction(dataHashes, createPubSub(sql)),
    usingLocks: (resources, routine, signals) =>
      usingLocks(locker, resources, routine, signals),
  };

  return {
    knex,
    services,

    run: <T>(fn: () => T) => withKnex(knex, fn),

    async close() {
      await knex.destroy();
    },
  };
}
