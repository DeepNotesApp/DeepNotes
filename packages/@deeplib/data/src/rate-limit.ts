import type { SqlRunner } from '@stdlib/data';
import type Redis from 'ioredis';
import type { Cluster } from 'ioredis';
import { Model } from 'objection';

/**
 * Counters that expire, shared across every server process. A counter's window
 * starts at its first hit.
 */
/** Runs SQL on whichever Knex instance the models were given, when called. */
export const modelSqlRunner: SqlRunner = (sql, params) =>
  knexSqlRunner(Model.knex())(sql, params);

/** Adapts a Knex instance to `SqlRunner`. */
export function knexSqlRunner(knex: {
  raw(
    sql: string,
    bindings: readonly unknown[],
  ): PromiseLike<{ rows: unknown[] }>;
}): SqlRunner {
  return async (sql, params) =>
    (await knex.raw(sql.replace(/\$\d+/g, '?'), params)).rows;
}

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

export class RedisRateLimitStore implements RateLimitStore {
  constructor(private readonly redis: () => Redis | Cluster) {}

  async hit(key: string, windowSeconds: number, refresh = false) {
    const redis = this.redis();

    const count = await redis.incr(key);

    // Start the window on the first use. Also repairs a key that lost its
    // expiration, so a counter can never get stuck.
    if (refresh || count === 1 || (await redis.ttl(key)) < 0) {
      await redis.expire(key, windowSeconds);
    }

    return count;
  }

  async peek(key: string) {
    const redis = this.redis();

    const [value, ttl] = await Promise.all([redis.get(key), redis.ttl(key)]);

    return {
      count: parseInt(value ?? '') || 0,
      ttlSeconds: Math.max(ttl, 0),
    };
  }

  async clear(key: string) {
    await this.redis().del(key);
  }

  async release(key: string) {
    // One step, so that a counter that expired meanwhile is not left at -1
    await this.redis().eval(
      `local count = tonumber(redis.call('get', KEYS[1]))
       if count ~= nil and count > 0 then redis.call('decr', KEYS[1]) end`,
      1,
      key,
    );
  }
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
 * Counters in a Postgres table, for hosts without Redis. Works through
 * transaction-pooling proxies and uses the database clock. The table creates
 * itself, so the database user needs `CREATE` rights.
 */
export class PostgresRateLimitStore implements RateLimitStore {
  private ready?: Promise<void>;

  constructor(private readonly run: SqlRunner) {}

  private ensureTable() {
    if (tableCreated) {
      return Promise.resolve();
    }

    return (this.ready ??= this.run(
      `CREATE UNLOGGED TABLE IF NOT EXISTS rate_limits (
         key text PRIMARY KEY,
         count integer NOT NULL,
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

  async hit(key: string, windowSeconds: number, refresh = false) {
    await this.ensureTable();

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

    // Expired rows are never read, so clean them up now and then
    if (Math.random() < 0.02) {
      this.run('DELETE FROM rate_limits WHERE expires_at <= now()', []).catch(
        () => undefined,
      );
    }

    return Number(rows[0].count);
  }

  async peek(key: string) {
    await this.ensureTable();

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
    await this.ensureTable();

    await this.run('DELETE FROM rate_limits WHERE key = $1', [key]);
  }

  async release(key: string) {
    await this.ensureTable();

    await this.run(
      `UPDATE rate_limits SET count = count - 1
       WHERE key = $1 AND expires_at > now() AND count > 0`,
      [key],
    );
  }
}

/**
 * `RATE_LIMIT_BACKEND=redis` (default) or `postgres`. Callers pass lazy
 * dependencies so that the unused one is never connected.
 */
export function createRateLimitStore(deps: {
  redis: () => Redis | Cluster;
  sql: SqlRunner;
}): RateLimitStore {
  return process.env.RATE_LIMIT_BACKEND === 'postgres'
    ? new PostgresRateLimitStore(deps.sql)
    : new RedisRateLimitStore(deps.redis);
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
