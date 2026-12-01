import { hashUserEmail } from '@deeplib/data';
import { bytesToBase64 } from '@stdlib/base64';
import { TRPCError } from '@trpc/server';
import type { Cluster, Redis } from 'ioredis';

const COOLDOWN_SECONDS = 60;

/**
 * Anyone can ask for a verification email to be sent again, so allow one per
 * address and minute.
 */
export async function withVerificationEmailCooldown(
  redis: Redis | Cluster,
  email: string,
  send: () => Promise<void>,
) {
  const key = `verification-email-cooldown:${bytesToBase64(
    hashUserEmail(email),
  )}`;

  if ((await redis.set(key, '1', 'EX', COOLDOWN_SECONDS, 'NX')) == null) {
    throw new TRPCError({
      code: 'TOO_MANY_REQUESTS',
      message:
        'A verification email was just sent. Please wait a minute before asking for another one.',
    });
  }

  try {
    await send();
  } catch (error) {
    // Nothing was sent, so don't make the person wait
    await redis.del(key);

    throw error;
  }
}
