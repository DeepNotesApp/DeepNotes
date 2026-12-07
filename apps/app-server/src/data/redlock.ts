import type { Locker } from '@stdlib/redlock';
import {
  knexRunner,
  PostgresLocker,
  usingLocks as _usingLocks,
} from '@stdlib/redlock';
import { once } from 'lodash';
import type { RedlockAbortSignal } from 'redlock';
import Redlock from 'redlock';

import { knex } from './knex';
import { getRedis } from './redis';

export const getRedlock = once((): Locker => {
  // LOCK_BACKEND=postgres keeps locks in Postgres, for hosts without Redis
  if (process.env.LOCK_BACKEND === 'postgres') {
    return new PostgresLocker(knexRunner(knex));
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- reaches into what the library does not type
  return new Redlock([getRedis() as any], {
    // The expected clock drift; for more details see:
    // http://redis.io/topics/distlock
    driftFactor: 0.01, // multiplied by lock ttl to determine drift time

    // The max number of times Redlock will attempt to lock a resource
    // before erroring.
    retryCount: 10,

    // the time in ms between attempts
    retryDelay: 200, // time in ms

    // the max time in ms randomly added to retries
    // to improve performance under high contention
    // see https://www.awsarchitectureblog.com/2015/03/backoff.html
    retryJitter: 200, // time in ms

    // The minimum remaining time on a lock before an extension is automatically
    // attempted with the `using` API.
    automaticExtensionThreshold: 500, // time in ms
  }) as unknown as Locker;
});

export function usingLocks<TResult>(
  resources: string[][],
  routine: (signals: RedlockAbortSignal[]) => Promise<TResult>,
  signals: RedlockAbortSignal[] = [],
) {
  return _usingLocks(getRedlock(), resources, routine, signals);
}
