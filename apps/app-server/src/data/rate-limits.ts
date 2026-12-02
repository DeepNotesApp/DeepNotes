import { createRateLimitStore, knexSqlRunner } from '@deeplib/data';
import { once } from 'lodash';

import { knex } from './knex';
import { getRedis } from './redis';

export const getRateLimits = once(() =>
  createRateLimitStore({ redis: getRedis, sql: knexSqlRunner(knex) }),
);
