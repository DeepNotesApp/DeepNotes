import type { RateLimitStore } from '@deeplib/data';
import { hashUserEmail } from '@deeplib/data';
import { bytesToBase64 } from '@stdlib/base64';
import { TRPCError } from '@trpc/server';

const COOLDOWN_SECONDS = 60;
const MAX_PER_DAY = 10;
const DAY_SECONDS = 24 * 60 * 60;

/**
 * Anyone can ask for a mail with a code to be sent, so allow one per `subject`
 * (an address, an account) a minute, and only so many a day.
 */
export async function withMailCooldown(
  limits: RateLimitStore,
  subject: string,
  send: () => Promise<void>,
) {
  const key = `mail-cooldown:${subject}`;
  const dailyKey = `mail-daily:${subject}`;

  // The first hit in the window claims the cooldown; later ones are refused
  if ((await limits.hit(key, COOLDOWN_SECONDS)) > 1) {
    throw new TRPCError({
      code: 'TOO_MANY_REQUESTS',
      message:
        'A verification email was just sent. Please wait a minute before asking for another one.',
    });
  }

  if ((await limits.hit(dailyKey, DAY_SECONDS)) > MAX_PER_DAY) {
    throw new TRPCError({
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many verification emails today. Please try again tomorrow.',
    });
  }

  try {
    await send();
  } catch (error) {
    // Nothing was sent, so don't make the person wait
    await Promise.all([limits.clear(key), limits.release(dailyKey)]);

    throw error;
  }
}

export const emailSubject = (email: string) =>
  bytesToBase64(hashUserEmail(email));
