import { dataHashes } from '@deeplib/data';
import { DataAbstraction } from '@stdlib/data';
import { once } from 'lodash';

import { getPubSub } from './pubsub';
import { getRedis } from './redis';

export const dataAbstraction = once(
  () => new DataAbstraction(dataHashes, getRedis(), getPubSub()),
);
