import { createHash, timingSafeEqual } from 'crypto';

const digest = (value: string) => createHash('sha256').update(value).digest();

/** Whether the header carries the secret. Without a secret, nothing does. */
export function isAuthorized(
  authorizationHeader: string | undefined,
  secret: string | undefined,
) {
  if (!secret || authorizationHeader == null) {
    return false;
  }

  return timingSafeEqual(
    digest(authorizationHeader),
    digest(`Bearer ${secret}`),
  );
}
