// The data layer as the scheduler Worker builds it, for tests that run against
// a throwaway Postgres and KeyDB (scripts/test-integration.sh)
import {
  createPubSub,
  createRedisInstance,
  dataHashes,
  getKnexConfig,
  modelSqlRunner,
} from '@deeplib/data';
import { DataAbstraction } from '@stdlib/data';
import Knex from 'knex';
import { once } from 'lodash';
import { Model } from 'objection';

export const getKnex = once(() => {
  const knex = Knex(getKnexConfig());

  Model.knex(knex as any);

  return knex;
});

export const getRedis = once(() => createRedisInstance());
const getSub = once(() => createRedisInstance({ subscriber: true }));

const getPubSub = once(() =>
  createPubSub({
    publisher: getRedis,
    subscriber: getSub,
    sql: modelSqlRunner,
  }),
);

export const dataAbstraction = once(
  () => new DataAbstraction(dataHashes, getRedis(), getPubSub()),
);

export { DEMO_MAX_IDLE_MS, purgeDemoUsers as purge } from '@deeplib/data';
