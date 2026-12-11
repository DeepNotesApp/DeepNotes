import type { RawQueryable } from '@stdlib/db';
import { AsyncLocalStorage } from 'async_hooks';

/** Aborted, with `error`, once the locks can no longer be counted on. */
export interface LockSignal extends AbortSignal {
  error?: Error;

  /**
   * Throws unless the locks are still held. Given a transaction, it asks the
   * database and keeps the locks from being taken over until the transaction
   * ends, so what it writes cannot be overtaken by another holder.
   */
  assertHeld(trx?: RawQueryable): Promise<void>;
}

export interface Locker {
  /** Runs `routine` holding every one of `resources`, or none of them. */
  using<T>(
    resources: string[],
    duration: number,
    routine: (signal: LockSignal) => Promise<T>,
  ): Promise<T>;
}

/** The locks the running code works under */
const held = new AsyncLocalStorage<readonly LockSignal[]>();

/**
 * Makes `assertLocksHeld` know about `signals` in `fn`. `usingLocks` does it
 * itself; this is for code the lock holder doesn't call, like a socket's.
 */
export function runHoldingLocks<T>(
  signals: readonly LockSignal[],
  fn: () => T,
): T {
  return held.run([...new Set([...(held.getStore() ?? []), ...signals])], fn);
}

/** `LockSignal.assertHeld` for every lock the running code works under. */
export async function assertLocksHeld(trx?: RawQueryable) {
  for (const signal of held.getStore() ?? []) {
    await signal.assertHeld(trx);
  }
}

/**
 * Runs `routine` holding all of `resources`. They are taken together, so two
 * callers can never block each other by each holding a part. A nested call can,
 * until it times out: take everything in one call wherever possible.
 */
export function usingLocks<TResult>(
  locker: Locker,
  resources: string[],
  routine: (signals: LockSignal[]) => Promise<TResult>,
  signals: LockSignal[] = [],
) {
  return locker.using(resources, process.env.DEV ? 30000 : 5000, (signal) => {
    const allSignals = [...signals, signal];

    return runHoldingLocks(allSignals, () => routine(allSignals));
  });
}

/** Throws if a lock is already known to be lost. Asks nobody. */
export function checkLockSignals(signals: readonly LockSignal[] = []) {
  for (const signal of signals) {
    if (signal.aborted) {
      throw signal.error;
    }
  }
}

export * from './postgres-locker';
