import type { RedlockAbortSignal } from 'redlock';

import type { Locker } from './index';

/**
 * Runs one SQL statement with `$1`-style placeholders, each used once and in
 * order, and scalar parameters only. Knex users should use `knexRunner`.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- values of any shape, stored and read by name
export type SqlRunner = (sql: string, params: unknown[]) => Promise<any[]>;

export interface PostgresLockerOptions {
  retryCount?: number;
  retryDelay?: number;
  retryJitter?: number;
  /** Extend the lease when this little time (ms) of it remains. */
  extensionThreshold?: number;
}

// Set once the table exists. A plain flag, not a promise, because a Worker
// can't share a pending operation between requests.
let tableCreated = false;

// Two processes creating the table at once can collide inside Postgres
const isCreationRace = (error: unknown) => {
  const { code } = (error ?? {}) as { code?: unknown };

  return code === '23505' || code === '42P07';
};

/**
 * Distributed locks as leases in a Postgres table.
 *
 * Unlike advisory locks, leases work through transaction-pooling proxies
 * (PgBouncer, Hyperdrive, Neon pooled), because no connection state is held.
 * All timing uses the database clock, so there is no cross-server clock drift.
 * A lease that is not extended expires, so a crashed server cannot block others.
 */
export class PostgresLocker implements Locker {
  private ready?: Promise<void>;
  private readonly options: Required<PostgresLockerOptions>;

  constructor(
    private readonly run: SqlRunner,
    options: PostgresLockerOptions = {},
  ) {
    this.options = {
      retryCount: 10,
      retryDelay: 200,
      retryJitter: 200,
      extensionThreshold: 500,
      ...options,
    };
  }

  private ensureTable() {
    // Self-bootstrapping so that existing databases need no manual migration
    if (tableCreated) {
      return Promise.resolve();
    }

    return (this.ready ??= this.run(
      `CREATE UNLOGGED TABLE IF NOT EXISTS locks (
         resource text PRIMARY KEY,
         token text NOT NULL,
         expires_at timestamptz NOT NULL
       )`,
      [],
    )
      .then(() => undefined)
      .catch((error) => {
        if (isCreationRace(error)) {
          return;
        }

        this.ready = undefined;
        throw error;
      })
      .then(() => {
        tableCreated = true;
      }));
  }

  private async tryAcquire(resources: string[], token: string, ttl: number) {
    // One statement per resource, in sorted order, so concurrent callers
    // take overlapping sets in the same order. Partial sets are rolled back.
    const taken: string[] = [];

    for (const resource of resources) {
      const rows = await this.run(
        `INSERT INTO locks (resource, token, expires_at)
         VALUES ($1, $2, now() + $3::int * interval '1 millisecond')
         ON CONFLICT (resource) DO UPDATE
           SET token = EXCLUDED.token, expires_at = EXCLUDED.expires_at
           WHERE locks.expires_at < now()
         RETURNING resource`,
        [resource, token, ttl],
      );

      if (rows.length === 0) {
        await this.release(taken, token);
        return false;
      }

      taken.push(resource);
    }

    return true;
  }

  private async release(resources: string[], token: string) {
    if (resources.length === 0) {
      return;
    }

    await this.run(
      `DELETE FROM locks
       WHERE token = $1 AND resource IN (SELECT jsonb_array_elements_text($2::jsonb))`,
      [token, JSON.stringify(resources)],
    );
  }

  private async extend(resources: string[], token: string, ttl: number) {
    const rows = await this.run(
      `UPDATE locks SET expires_at = now() + $1::int * interval '1 millisecond'
       WHERE token = $2 AND resource IN (SELECT jsonb_array_elements_text($3::jsonb))
         AND expires_at > now()
       RETURNING resource`,
      [ttl, token, JSON.stringify(resources)],
    );

    return rows.length === resources.length;
  }

  async using<T>(
    resources: string[],
    duration: number,
    routine: (signal: RedlockAbortSignal) => Promise<T>,
  ): Promise<T> {
    const sorted = [...new Set(resources)].sort();
    const token = globalThis.crypto.randomUUID();
    const { retryCount, retryDelay, retryJitter, extensionThreshold } =
      this.options;

    await this.ensureTable();

    let acquired = false;
    for (let attempt = 0; attempt <= retryCount; attempt++) {
      if (await this.tryAcquire(sorted, token, duration)) {
        acquired = true;
        break;
      }

      if (attempt < retryCount) {
        await new Promise((resolve) =>
          setTimeout(resolve, retryDelay + Math.random() * retryJitter),
        );
      }
    }

    if (!acquired) {
      throw new Error(
        `Could not acquire locks (${sorted.join(', ')}) after ${
          retryCount + 1
        } attempts`,
      );
    }

    const controller = new AbortController();
    const signal = controller.signal as RedlockAbortSignal;
    const abort = (error: Error) => {
      signal.error = error;
      controller.abort();
    };

    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const schedule = () => {
      timer = setTimeout(
        async () => {
          try {
            if (!(await this.extend(sorted, token, duration))) {
              abort(new Error(`Lost locks (${sorted.join(', ')})`));
              return;
            }
          } catch (error) {
            // A failed extension may succeed on the next try while the lease lasts
          }

          if (!stopped && !signal.aborted) {
            schedule();
          }
        },
        Math.max(duration - extensionThreshold * 2, duration / 2),
      );
    };
    schedule();

    try {
      return await routine(signal);
    } finally {
      stopped = true;
      clearTimeout(timer);
      // Best effort: an unreleased lease just expires
      await this.release(sorted, token).catch(() => undefined);
    }
  }
}

/** Adapts a Knex instance (which uses `?` placeholders) to a SqlRunner. */
export function knexRunner(knex: {
  raw(
    sql: string,
    bindings: readonly unknown[],
  ): PromiseLike<{ rows: unknown[] }>;
}): SqlRunner {
  return async (sql, params) =>
    (await knex.raw(sql.replace(/\$\d+/g, '?'), params)).rows;
}
