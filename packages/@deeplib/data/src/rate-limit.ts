import type { SqlRunner } from '@stdlib/db';

export interface RateLimitStore {
  /**
   * Counts one use of `key` and returns the new count. With `refresh`, every
   * hit restarts the window; without it the window is fixed by the first hit.
   */
  hit(key: string, windowSeconds: number, refresh?: boolean): Promise<number>;

  /** Current count and the seconds until it resets, or zeros if there is none. */
  peek(key: string): Promise<{ count: number; ttlSeconds: number }>;

  clear(key: string): Promise<void>;

  /**
   * Takes back one use that was counted (a use that turned out not to count).
   * Never goes below zero, and leaves an expired or missing counter alone.
   */
  release(key: string): Promise<void>;
}

/**
 * Counters in a Postgres table (`rate_limits`, see the migrations), shared by
 * every server. A counter's window starts at its first hit. Works through
 * transaction-pooling proxies and uses the database clock. Expired rows are
 * removed by the scheduled jobs.
 */
export class PostgresRateLimitStore implements RateLimitStore {
  constructor(private readonly run: SqlRunner) {}

  async hit(key: string, windowSeconds: number, refresh = false) {
    // An expired counter starts over; otherwise it counts up. The window moves
    // only when the counter started over, or when asked to refresh.
    const rows = await this.run(
      `INSERT INTO rate_limits (key, count, expires_at)
       VALUES ($1, 1, now() + $2::int * interval '1 second')
       ON CONFLICT (key) DO UPDATE SET
         count = CASE WHEN rate_limits.expires_at <= now()
                      THEN 1 ELSE rate_limits.count + 1 END,
         expires_at = CASE WHEN rate_limits.expires_at <= now() OR $3::boolean
                           THEN now() + $4::int * interval '1 second'
                           ELSE rate_limits.expires_at END
       RETURNING count`,
      [key, windowSeconds, refresh, windowSeconds],
    );

    return Number(rows[0].count);
  }

  async peek(key: string) {
    const rows = await this.run(
      `SELECT count, ceil(extract(epoch FROM expires_at - now()))::int AS ttl
       FROM rate_limits WHERE key = $1 AND expires_at > now()`,
      [key],
    );

    return rows.length === 0
      ? { count: 0, ttlSeconds: 0 }
      : { count: Number(rows[0].count), ttlSeconds: Number(rows[0].ttl) };
  }

  async clear(key: string) {
    await this.run('DELETE FROM rate_limits WHERE key = $1', [key]);
  }

  async release(key: string) {
    await this.run(
      `UPDATE rate_limits SET count = count - 1
       WHERE key = $1 AND expires_at > now() AND count > 0`,
      [key],
    );
  }
}

/**
 * Counts one use of `key` and says whether it is still within `limit` uses per
 * `windowSeconds`. The window starts at the first use.
 */
export async function consumeRateLimit(
  store: RateLimitStore,
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<boolean> {
  return (await store.hit(key, windowSeconds)) <= limit;
}
