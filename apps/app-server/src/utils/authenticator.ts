import type { RateLimitStore } from '@deeplib/data';
import { authenticator } from 'otplib';

// One step either side of the current one (30 s each): a code typed as the
// step changes, or from a phone whose clock is a little off, still works.
// This is the window RFC 6238 recommends; wrong guesses are rate limited.
const checker = authenticator.clone({ window: 1 });

// Longer than the code stays valid
const USED_CODE_SECONDS = 120;

/**
 * Whether the code is right and has not been used: whoever sees one typed must
 * not be able to use it again while it lasts.
 */
export async function useAuthenticatorToken(input: {
  limits: RateLimitStore;
  userId: string;
  token: string;
  secret: string;
}) {
  return (
    checker.check(input.token, input.secret) &&
    (await input.limits.hit(
      `authenticator-code-used:${input.userId}:${input.token}`,
      USED_CODE_SECONDS,
    )) === 1
  );
}
