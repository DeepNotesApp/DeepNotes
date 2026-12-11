import type { SqlRunner } from '@stdlib/db';
import { knexRunner } from '@stdlib/db';
import { Model } from 'objection';

/** Runs SQL on whichever Knex instance the models were given, when called. */
export const modelSqlRunner: SqlRunner = (sql, params) =>
  knexRunner(Model.knex())(sql, params);
