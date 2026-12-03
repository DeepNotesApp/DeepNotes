import type { AccessTokenPayload } from '@deeplib/misc';
import cookie from 'cookie';
import jwt from 'jsonwebtoken';

/**
 * The session of a connection, from the same cookies the Node collab server
 * reads. `undefined` is an unauthenticated visitor, who may only open pages
 * of public groups.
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
