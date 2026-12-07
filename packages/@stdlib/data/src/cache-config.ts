export interface SimpleLRUCache {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- values of any shape, stored and read by name
  cache: Record<string, any>;

  reset(): void;

  get(key: string, hit?: boolean): unknown;
  set(key: string, value: unknown, hit?: boolean): void;

  del(key: string): void;
}

/**
 * DATA_CACHE_BACKEND=none turns the Redis copy of the data off: every read
 * that misses the in-process cache goes to Postgres. Publishing updates
 * (so other instances refresh their in-process caches) still uses Redis.
 */
export function remoteCacheEnabled() {
  return process.env.DATA_CACHE_BACKEND !== 'none';
}

/**
 * LOCAL_CACHE_BACKEND=none turns the in-process cache off. That cache is kept
 * fresh by messages from the other services, so a process that doesn't receive
 * them (a Cloudflare Worker) must read from Postgres instead of trusting it.
 */
export function localCacheEnabled() {
  return process.env.LOCAL_CACHE_BACKEND !== 'none';
}

export const DEFAULT_LOCAL_TTL = 1 * 24 * 60 * 60; // 1 day
export const DEFAULT_REMOTE_TTL = 7 * 24 * 60 * 60; // 7 days
