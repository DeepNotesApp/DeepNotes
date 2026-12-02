import type { RateLimitStore } from '@deeplib/data';
import { hashUserEmail } from '@deeplib/data';
import { bytesToBase64 } from '@stdlib/base64';
import { TRPCError } from '@trpc/server';

const COOLDOWN_SECONDS = 60;

/**
 * Anyone can ask for a verification email to be sent again, so allow one per
 * address and minute.
 */
export async function withVerificationEmailCooldown(
  limits: RateLimitStore,
  email: string,
  send: () => Promise<void>,
) {
  const key = `verification-email-cooldown:${bytesToBase64(
    hashUserEmail(email),
  )}`;

  // The first hit in the window claims the cooldown; later ones are refused
  if ((await limits.hit(key, COOLDOWN_SECONDS)) > 1) {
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
    await limits.clear(key);

    throw error;
  }
}
