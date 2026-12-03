import { describe, expect, it } from 'vitest';

import { CookieJar, parseCookies } from '../src/cookies';

describe('cookies of a Worker', () => {
  it('reads the cookie header', () => {
    expect(parseCookies('a=1; loggedIn=true; t=x%20y')).toEqual({
      a: '1',
      loggedIn: 'true',
      t: 'x y',
    });
    expect(parseCookies(null)).toEqual({});
  });

  it('writes what a session needs', () => {
    const jar = new CookieJar();

    jar.setCookie('accessToken', 'a.b.c', {
      secure: true,
      domain: 'deepnotes.app',
      path: '/',
      sameSite: 'strict',
      httpOnly: true,
      expires: new Date('2030-01-01T00:00:00Z'),
    });

    expect(jar.headers[0]).toBe(
      'accessToken=a.b.c; Domain=deepnotes.app; Path=/; Expires=Tue, 01 Jan 2030 00:00:00 GMT; HttpOnly; Secure; SameSite=Strict',
    );
  });

  it('clears a cookie by expiring it, with the options it was set with', () => {
    const jar = new CookieJar();

    jar.clearCookie('refreshToken', {
      path: '/',
      httpOnly: true,
      secure: true,
    });

    expect(jar.headers[0]).toContain('refreshToken=;');
    expect(jar.headers[0]).toContain('Expires=Thu, 01 Jan 1970');
    expect(jar.headers[0]).toContain('Path=/');
    expect(jar.headers[0]).toContain('HttpOnly');
  });
});
