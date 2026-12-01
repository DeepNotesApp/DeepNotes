import type Redis from 'ioredis';
import type { Cluster } from 'ioredis';

/**
 * Counts one use of `key` and says whether it is still within `limit` uses per
 * `windowSeconds`. The window starts at the first use.
 *
 * Shared through Redis, so it holds across every server process.
 */
export async function consumeRateLimit(
  redis: Redis | Cluster,
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<boolean> {
  const count = await redis.incr(key);

  // Start the window on the first use. Also repairs a key that lost its
  // expiration, so a counter can never get stuck.
  if (count === 1 || (await redis.ttl(key)) < 0) {
    await redis.expire(key, windowSeconds);
  }

  return count <= limit;
}
