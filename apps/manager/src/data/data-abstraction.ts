import { createPubSub, dataHashes } from '@deeplib/data';
import { DataAbstraction } from '@stdlib/data';
import { once } from 'lodash';

export const dataAbstraction = once(
  () => new DataAbstraction(dataHashes, createPubSub()),
);
