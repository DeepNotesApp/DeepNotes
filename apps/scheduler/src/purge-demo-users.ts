import { purgeDemoUsers as purge } from '@deeplib/data';

import { dataAbstraction } from './data/data-abstraction';

export { DEMO_MAX_IDLE_MS } from '@deeplib/data';

export function purgeDemoUsers(options?: { now?: Date; limit?: number }) {
  return purge(dataAbstraction(), options);
}
