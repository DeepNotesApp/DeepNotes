// The data layer as the Workers build it, for tests that run against a
// throwaway Postgres (scripts/test-integration.sh)
import { DataAbstraction } from '@stdlib/data';
import Knex from 'knex';
import { once } from 'lodash';
import { Model } from 'objection';

import { dataHashes } from '../../src/data-hashes';
import { getKnexConfig } from '../../src/postgres';
import { createPubSub } from '../../src/pubsub';

export const getKnex = once(() => {
  const knex = Knex(getKnexConfig());

  Model.knex(knex as any);

  return knex;
});

export const getPubSub = once(() => createPubSub());

export const dataAbstraction = once(
  () => new DataAbstraction(dataHashes, getPubSub()),
);
