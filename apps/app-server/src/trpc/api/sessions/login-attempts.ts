import type { RateLimitStore } from '@deeplib/data';
import { hashUserEmail } from '@deeplib/data';
import { bytesToBase64 } from '@stdlib/base64';
import { reserveAttempt } from 'src/utils/attempts';

/**
 * Wrong guesses allowed in one window: for an address from one IP, from one IP
 * over all addresses, and for an address from everywhere. The last is the
 * loosest, and does not hold back a device that has signed in to the account
 * before: otherwise anyone who knows an address could lock its owner out.
 */
export const MAX_FAILED_LOGINS_PER_PAIR = 4;
export const MAX_FAILED_LOGINS_PER_IP = 10;
export const MAX_FAILED_LOGINS_PER_EMAIL = 20;
export const FAILED_LOGIN_WINDOW_SECONDS = 15 * 60;

export async function reserveLoginAttempt(input: {
  limits: RateLimitStore;
  ip: string;
  email: string;
  isKnownDevice: () => Promise<boolean>;
}) {
  // Keyed by the same hash the database uses, to keep addresses out of the store
  const email = bytesToBase64(hashUserEmail(input.email));

  return await reserveAttempt({
    limits: input.limits,
    windowSeconds: FAILED_LOGIN_WINDOW_SECONDS,
    what: 'failed login attempts',
    counters: [
      {
        key: `pair-failed-login-attempts:${email}:${input.ip}`,
        max: MAX_FAILED_LOGINS_PER_PAIR,
      },
      {
        key: `ip-failed-login-attempts:${input.ip}`,
        max: MAX_FAILED_LOGINS_PER_IP,
      },
      {
        key: `email-failed-login-attempts:${email}`,
        max: MAX_FAILED_LOGINS_PER_EMAIL,
        waived: input.isKnownDevice,
      },
    ],
  });
}
