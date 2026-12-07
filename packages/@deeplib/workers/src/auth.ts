import type { AccessTokenPayload } from '@deeplib/misc';
import cookie from 'cookie';
import jwt from 'jsonwebtoken';

/**
 * The session of a connection, from the same cookies the Node servers read.
 * `undefined` is an unauthenticated visitor.
 */
export function getSessionId(request: Request, accessSecret: string) {
  const cookies = cookie.parse(request.headers.get('cookie') ?? '');

  if (cookies['accessToken'] == null || cookies['loggedIn'] !== 'true') {
    return undefined;
  }

  try {
    const payload = jwt.verify(
      cookies['accessToken'],
      accessSecret,
    ) as unknown as AccessTokenPayload;

    return payload.sid;
  } catch {
    return undefined;
  }
}

/**
 * A browser that says it is signed in but carries no valid access token: it
 * has to refresh it first. Taken for a visitor, it would be told that nothing
 * of its own exists, and keep that connection.
 */
export function isAccessTokenLapsed(request: Request, accessSecret: string) {
  const cookies = cookie.parse(request.headers.get('cookie') ?? '');

  return (
    cookies['loggedIn'] === 'true' &&
    getSessionId(request, accessSecret) == null
  );
}

/**
 * Browsers send the cookies of a site along with a WebSocket opened by any
 * other page of the same site (a sibling subdomain, for example), and nothing
 * else stops that page from acting as the user. `allowedOrigins` is a comma
 * separated list of the origins of the web client. When it is not set,
 * everything is accepted. A request without an Origin did not come from a
 * browser page, so it can't ride on someone's cookies.
 */
export function isOriginAllowed(request: Request, allowedOrigins?: string) {
  if (allowedOrigins == null || allowedOrigins.trim() === '') {
    return true;
  }

  const origin = request.headers.get('origin');

  if (origin == null) {
    return true;
  }

  return allowedOrigins
    .split(',')
    .map((allowed) => allowed.trim())
    .includes(origin);
}
