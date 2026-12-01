import type Redis from 'ioredis';
import type { Cluster } from 'ioredis';

export const EMAIL_LOOKUP_LIMIT = 60;
export const EMAIL_LOOKUP_WINDOW_SECONDS = 10 * 60;

/**
 * Counts one look-up of an account by email address, which is how people are
 * invited. Returns false once the user has used up their share, so the
 * look-up cannot be used to find out who has an account.
 *
 * Shared through Redis, so it holds across every server process.
 */
export async function allowEmailLookup(
  redis: Redis | Cluster,
  userId: string,
): Promise<boolean> {
  const key = `email-lookups:${userId}`;

  const count = await redis.incr(key);

  // Start the window on the first look-up. Also repairs a key that lost its
  // expiration, so a counter can never get stuck.
  if (count === 1 || (await redis.ttl(key)) < 0) {
    await redis.expire(key, EMAIL_LOOKUP_WINDOW_SECONDS);
  }

  return count <= EMAIL_LOOKUP_LIMIT;
}
