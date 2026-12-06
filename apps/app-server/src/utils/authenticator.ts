import { authenticator } from 'otplib';

// One step either side of the current one (30 s each): a code typed as the
// step changes, or from a phone whose clock is a little off, still works.
// This is the window RFC 6238 recommends; wrong guesses are rate limited.
const checker = authenticator.clone({ window: 1 });

export function checkAuthenticatorToken(token: string, secret: string) {
  return checker.check(token, secret);
}
