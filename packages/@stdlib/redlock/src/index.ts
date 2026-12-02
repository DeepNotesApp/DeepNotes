import type { RedlockAbortSignal } from 'redlock';

export type { RedlockAbortSignal };

/** The part of Redlock that `usingLocks` needs; also implemented by PostgresLocker. */
export interface Locker {
  using<T>(
    resources: string[],
    duration: number,
    routine: (signal: RedlockAbortSignal) => Promise<T>,
  ): Promise<T>;
}

export function usingLocks<TResult>(
  redlock: Locker,
  resources: string[][],
  routine: (signals: RedlockAbortSignal[]) => Promise<TResult>,
  signals: RedlockAbortSignal[] = [],
) {
  let func = routine;

  for (const nodeResources of resources) {
    const prevFunc = func;

    func = (signals) =>
      redlock.using(nodeResources, process.env.DEV ? 30000 : 5000, (signal) =>
        prevFunc([...signals, signal]),
      );
  }

  return func(signals);
}

export function checkRedlockSignalAborted(signals: RedlockAbortSignal[] = []) {
  for (const signal of signals) {
    if (signal.aborted) {
      throw signal.error;
    }
  }
}

export * from './postgres-locker';
