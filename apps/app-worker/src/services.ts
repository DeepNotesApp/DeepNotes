import {
  createPubSub,
  createRateLimitStore,
  createRedisInstance,
  dataHashes,
  knexSqlRunner,
} from '@deeplib/data';
import { createWorkerKnex, withKnex } from '@deeplib/workers/knex';
import type { PubSub } from '@stdlib/data';
import { DataAbstraction } from '@stdlib/data';
import {
  knexRunner,
  PostgresLocker,
  usingLocks as _usingLocks,
} from '@stdlib/redlock';
import type { Services } from 'src/trpc/build-context';

/**
 * What one request uses to reach the database. Workers don't let a connection
 * outlive the request that opened it, so each request has its own, and
 * `close()` ends them once the response is made.
 */
export function createRequestServices() {
  const knex = createWorkerKnex();
  const sql = knexSqlRunner(knex);

  const basePubSub = createPubSub({
    publisher: () => {
      throw new Error('Redis is not available in a Worker');
    },
    subscriber: () => {
      throw new Error('Redis is not available in a Worker');
    },
    sql,
  });

  // A request tells the realtime servers what changed, but never listens: a
  // listening connection can't outlive it, and the cache it would keep up to
  // date is switched off (see wrangler.jsonc). The publishing is not waited
  // for by the code that asks for it, so `close()` waits for it.
  const publishing = new Set<Promise<unknown>>();

  const pubsub: PubSub = {
    publish: (channel, message) => {
      const promise = Promise.resolve(basePubSub.publish(channel, message));

      publishing.add(promise);

      void promise
        .catch(() => undefined)
        .finally(() => publishing.delete(promise));

      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- reaches into what the library does not type
      return promise as any;
    },
    subscribe: async () => undefined,
    unsubscribe: async () => undefined,
    on: () => pubsub,
    off: () => pubsub,
  } as unknown as PubSub;

  // Never connects: every Redis-backed feature is switched off in wrangler.jsonc
  const redis = createRedisInstance();

  const dataAbstraction = withKnex(
    knex,
    () => new DataAbstraction(dataHashes, redis, pubsub),
  );

  const locker = new PostgresLocker(knexRunner(knex));

  const services: Services = {
    rateLimits: createRateLimitStore({ redis: () => redis, sql }),
    dataAbstraction,
    usingLocks: (resources, routine, signals) =>
      _usingLocks(locker, resources, routine, signals),
  };

  return {
    knex,
    services,

    run: <T>(fn: () => T) => withKnex(knex, fn),

    async close() {
      await Promise.allSettled([...publishing]);
      await knex.destroy();
    },
  };
}
