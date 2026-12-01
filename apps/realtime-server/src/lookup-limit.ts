import { consumeRateLimit } from '@deeplib/data';
import type Redis from 'ioredis';
import type { Cluster } from 'ioredis';

export const EMAIL_LOOKUP_LIMIT = 60;
export const EMAIL_LOOKUP_WINDOW_SECONDS = 10 * 60;

/**
 * Counts one look-up of an account by email address, which is how people are
 * invited. Returns false once the user has used up their share, so the
 * look-up cannot be used to find out who has an account.
 */
export async function allowEmailLookup(
  redis: Redis | Cluster,
  userId: string,
): Promise<boolean> {
  return await consumeRateLimit(
    redis,
    `email-lookups:${userId}`,
    EMAIL_LOOKUP_LIMIT,
    EMAIL_LOOKUP_WINDOW_SECONDS,
  );
}
