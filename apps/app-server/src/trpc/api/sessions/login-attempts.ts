import type { RateLimitStore } from '@deeplib/data';
import { hashUserEmail } from '@deeplib/data';
import { bytesToBase64 } from '@stdlib/base64';
import { TRPCError } from '@trpc/server';

/** Wrong guesses allowed per address, and per IP, in one window. */
export const MAX_FAILED_LOGINS = 4;
export const FAILED_LOGIN_WINDOW_SECONDS = 15 * 60;

// Keyed by the same hash the database uses, to keep addresses out of the store
const emailKey = (email: string) =>
  `email-failed-login-attempts:${bytesToBase64(hashUserEmail(email))}`;
const ipKey = (ip: string) => `ip-failed-login-attempts:${ip}`;

export interface LoginAttempt {
  /** The attempt was a wrong guess: it stays counted. */
  keep(): void;

  /** Gives the attempt back unless it was kept. Safe to call twice. */
  settle(): Promise<void>;
}

/**
 * Counts the attempt before anything is checked, in one atomic step per
 * counter, so that guesses sent all at once cannot all slip under the limit.
 * Only a wrong guess stays counted (`keep`): an attempt that gets in, or that
 * is refused for another reason, is given back by `settle`.
 *
 * The window is fixed by the first attempt. Attempts made while blocked are
 * not counted, so trying again and again does not extend the block.
 */
export async function reserveLoginAttempt(input: {
  limits: RateLimitStore;
  ip: string;
  email: string;
}): Promise<LoginAttempt> {
  // The demo account is shared by design, so only the IP counter applies
  const keys = [
    ipKey(input.ip),
    ...(input.email === 'demo' ? [] : [emailKey(input.email)]),
  ];

  const counts = await Promise.all(
    keys.map((key) => input.limits.hit(key, FAILED_LOGIN_WINDOW_SECONDS)),
  );

  const release = () =>
    Promise.all(keys.map((key) => input.limits.release(key))).then(
      () => undefined,
    );

  if (Math.max(...counts) > MAX_FAILED_LOGINS) {
    const ttls = await Promise.all(keys.map((key) => input.limits.peek(key)));

    await release();

    throw new TRPCError({
      message: `Too many failed login attempts. Try again in ${Math.ceil(
        Math.max(...ttls.map((entry) => entry.ttlSeconds)) / 60,
      )} minutes.`,
      code: 'TOO_MANY_REQUESTS',
    });
  }

  let kept = false;
  let settled = false;

  return {
    keep: () => {
      kept = true;
    },

    settle: async () => {
      if (kept || settled) {
        return;
      }

      settled = true;

      await release();
    },
  };
}
