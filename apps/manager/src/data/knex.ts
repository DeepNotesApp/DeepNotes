import { getKnexConfig } from '@deeplib/data';
import Knex from 'knex';
import { once } from 'lodash';
import { Model } from 'objection';

export const initKnex = once(() => {
  const knex = Knex(getKnexConfig());

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- reaches into what the library does not type
  Model.knex(knex as any);
});
