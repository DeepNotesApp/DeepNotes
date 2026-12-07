import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';

import { isAccessTokenLapsed } from '../src/auth';

const SECRET = 'secret';

const request = (cookies: Record<string, string>) =>
  new Request('https://realtime.example/', {
    headers: {
      cookie: Object.entries(cookies)
        .map(([name, value]) => `${name}=${value}`)
        .join('; '),
    },
  });

const token = (expiresIn: number) =>
  jwt.sign({ sid: 'session' }, SECRET, { expiresIn });

describe('isAccessTokenLapsed', () => {
  it('is true for a signed-in browser without a valid token', () => {
    expect(isAccessTokenLapsed(request({ loggedIn: 'true' }), SECRET)).toBe(
      true,
    );
    expect(
      isAccessTokenLapsed(
        request({ loggedIn: 'true', accessToken: token(-1) }),
        SECRET,
      ),
    ).toBe(true);
  });

  it('is false for a signed-in browser with one, and for visitors', () => {
    expect(
      isAccessTokenLapsed(
        request({ loggedIn: 'true', accessToken: token(60) }),
        SECRET,
      ),
    ).toBe(false);
    expect(isAccessTokenLapsed(request({}), SECRET)).toBe(false);
  });
});
