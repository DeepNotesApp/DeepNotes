import { getKnexConfig } from '@deeplib/data';
import Knex from 'knex';
import { once } from 'lodash';
import { Model } from 'objection';

export const getKnex = once(() => {
  const knex = Knex(getKnexConfig());

  Model.knex(knex as any);

  return knex;
});

export const initKnex = getKnex;
