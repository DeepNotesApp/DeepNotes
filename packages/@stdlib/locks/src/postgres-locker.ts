import type { SqlRunner } from '@stdlib/db';
import { knexRunner } from '@stdlib/db';

import type { Locker, LockSignal } from './index';

export interface PostgresLockerOptions {
  retryCount?: number;
  retryDelay?: number;
  retryJitter?: number;
  /** Extend the lease when this little time (ms) of it remains. */
  extensionThreshold?: number;
}

const IN_RESOURCES = 'IN (SELECT jsonb_array_elements_text($2::jsonb))';

/**
 * Distributed locks as leases in a Postgres table (`locks`, see the migrations).
 *
 * Unlike advisory locks, leases work through transaction-pooling proxies
 * (PgBouncer, Hyperdrive, Neon pooled), because no connection state is held.
 * All timing uses the database clock, so there is no cross-server clock drift.
 * A lease that is not extended expires, so a crashed server cannot block others.
 */
export class PostgresLocker implements Locker {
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

  private async tryAcquire(resources: string[], token: string, ttl: number) {
    // One statement per resource, in sorted order, so concurrent callers
    // take overlapping sets in the same order. Partial sets are rolled back.
    const taken: string[] = [];

    try {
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
    } catch (error) {
      await this.release(taken, token).catch(() => undefined);
      throw error;
    }

    return true;
  }

  private async release(resources: string[], token: string) {
    if (resources.length === 0) {
      return;
    }

    await this.run(
      `DELETE FROM locks WHERE token = $1 AND resource ${IN_RESOURCES}`,
      [token, JSON.stringify(resources)],
    );
  }

  private async extend(resources: string[], token: string, ttl: number) {
    // Rows are locked in the order `assertHeld` locks them, or they deadlock
    const rows = await this.run(
      `UPDATE locks SET expires_at = now() + $1::int * interval '1 millisecond'
       WHERE resource IN (
         SELECT resource FROM locks
         WHERE token = $2
           AND resource IN (SELECT jsonb_array_elements_text($3::jsonb))
           AND expires_at > now()
         ORDER BY resource FOR UPDATE
       )
       RETURNING resource`,
      [ttl, token, JSON.stringify(resources)],
    );

    return rows.length === resources.length;
  }

  async using<T>(
    resources: string[],
    duration: number,
    routine: (signal: LockSignal) => Promise<T>,
  ): Promise<T> {
    const sorted = [...new Set(resources)].sort();
    const names = sorted.join(', ');
    const token = globalThis.crypto.randomUUID();
    const { retryCount, retryDelay, retryJitter, extensionThreshold } =
      this.options;

    // When the attempt that got the locks was sent: the lease cannot have
    // started earlier, so counting from here never overestimates it
    let leaseStart: number | undefined;

    for (let attempt = 0; attempt <= retryCount; attempt++) {
      const sentAt = Date.now();

      if (await this.tryAcquire(sorted, token, duration)) {
        leaseStart = sentAt;
        break;
      }

      if (attempt < retryCount) {
        await new Promise((resolve) =>
          setTimeout(resolve, retryDelay + Math.random() * retryJitter),
        );
      }
    }

    if (leaseStart == null) {
      throw new Error(
        `Could not acquire locks (${names}) after ${retryCount + 1} attempts`,
      );
    }

    const controller = new AbortController();
    const signal = controller.signal as LockSignal;
    const abort = (message: string) => {
      if (!signal.aborted) {
        signal.error = new Error(message);
        controller.abort();
      }
    };

    signal.assertHeld = async (trx) => {
      if (!signal.aborted && trx != null) {
        const rows = await knexRunner(trx)(
          `SELECT resource FROM locks
           WHERE token = $1 AND resource ${IN_RESOURCES}
             AND expires_at > clock_timestamp()
           ORDER BY resource FOR UPDATE`,
          [token, JSON.stringify(sorted)],
        );

        if (rows.length !== sorted.length) {
          abort(`Lost locks (${names})`);
        }
      }

      if (signal.aborted) {
        throw signal.error;
      }
    };

    let expiry: ReturnType<typeof setTimeout> | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    // Extensions that fail or hang must not leave the holder believing it
    // still has locks that others can by now take
    const expireAfter = (start: number) => {
      clearTimeout(expiry);
      expiry = setTimeout(
        () => abort(`Lost locks (${names}): the lease expired`),
        start + duration - Date.now(),
      );
    };

    const schedule = (delay: number) => {
      timer = setTimeout(async () => {
        const sentAt = Date.now();
        let next = Math.max(duration - extensionThreshold * 2, duration / 2);

        try {
          if (!(await this.extend(sorted, token, duration))) {
            abort(`Lost locks (${names})`);
          } else if (!stopped && !signal.aborted) {
            expireAfter(sentAt);
          }
        } catch {
          // There may be time for another try before the lease ends
          next = Math.min(retryDelay, duration / 10);
        }

        if (!stopped && !signal.aborted) {
          schedule(next);
        }
      }, delay);
    };

    expireAfter(leaseStart);
    schedule(Math.max(duration - extensionThreshold * 2, duration / 2));

    try {
      return await routine(signal);
    } finally {
      stopped = true;
      clearTimeout(timer);
      clearTimeout(expiry);
      // Best effort: an unreleased lease just expires
      await this.release(sorted, token).catch(() => undefined);
    }
  }
}
