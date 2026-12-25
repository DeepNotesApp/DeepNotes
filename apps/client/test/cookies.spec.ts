import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  getCookie,
  parseCookies,
  removeCookie,
} from '../src/shared/utils/cookies';

describe('cookies', () => {
  afterEach(() => void vi.unstubAllGlobals());

  it('are read by their whole name', () => {
    vi.stubGlobal('document', { cookie: 'notloggedIn=x; loggedIn=true; a=' });

    expect(getCookie('loggedIn')).toBe('true');
    expect(getCookie('a')).toBe('');
    expect(getCookie('missing')).toBeUndefined();
  });

  it('survive the odd ones that other scripts leave', () => {
    const cookies = parseCookies('bad=%E0%A4%A; b=1=2; flag; c=a%20b');

    expect(Object.fromEntries(cookies)).toEqual({
      bad: '%E0%A4%A',
      b: '1=2',
      c: 'a b',
    });
    expect(parseCookies('').size).toBe(0);
  });

  it('are removed with the domain and path they were set with', () => {
    const document = { cookie: '' };
    vi.stubGlobal('document', document);

    removeCookie('loggedIn', { domain: 'deepnotes.app' });

    expect(document.cookie).toBe(
      'loggedIn=; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/; Domain=deepnotes.app',
    );
  });
});
