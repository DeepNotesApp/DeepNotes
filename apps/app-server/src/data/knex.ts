import { getKnexConfig } from '@deeplib/data';
import Knex from 'knex';
import { Model } from 'objection';

export const knex = Knex(getKnexConfig());

Model.knex(knex);
