import { createPubSub, modelSqlRunner } from '@deeplib/data';
import { once } from 'lodash';

import { getRedis, getSub } from './redis';

export const getPubSub = once(() =>
  createPubSub({
    publisher: getRedis,
    subscriber: getSub,
    sql: modelSqlRunner,
  }),
);
