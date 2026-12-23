import { beforeEach, describe, expect, it } from 'vitest';

import {
  localPath,
  pathAfterLogin,
  rememberPlanChoice,
} from '../src/features/auth/after-login';

const origin = 'https://deepnotes.app';

let data: Map<string, string>;
const local = {
  getItem: (key: string) => data.get(key) ?? null,
  setItem: (key: string, value: string) => void data.set(key, value),
  removeItem: (key: string) => void data.delete(key),
};

beforeEach(() => (data = new Map()));

describe('the address in ?redirect=', () => {
  it.each(['/pages/abc?elem=1#x', '/account/general', '/pages/a%20b'])(
    'may be a path of this site: %s',
    (path) => expect(localPath(path, origin)).toBe(path),
  );

  it.each([
    'https://evil.example/pages',
    '//evil.example',
    '/\\evil.example',
    'javascript:alert(1)',
    'data:text/html,x',
    'https://deepnotes.app.evil.example',
    ['/pages'],
    undefined,
    null,
  ])('is ignored otherwise: %s', (redirect) =>
    expect(localPath(redirect, origin)).toBeUndefined(),
  );

  it.each([`${origin}//evil.example`, `${origin}/\\evil.example`])(
    'never becomes the address of another site: %s',
    (redirect) => {
      const path = localPath(redirect, origin)!;

      expect(new URL(path, origin).origin).toBe(origin);
    },
  );
});

describe('where the login leads', () => {
  const after = (redirect?: string) =>
    pathAfterLogin({ redirect, local, origin });

  it('is the pages, or where the user was going', () => {
    expect(after()).toBe('/pages');
    expect(after('/pages/abc')).toBe('/pages/abc');
    expect(after('https://evil.example')).toBe('/pages');
  });

  it('is the pricing page once, for who registered to buy Pro', () => {
    rememberPlanChoice('pro', local);

    expect(after()).toBe('/pricing');
    expect(after()).toBe('/pages');
  });

  it('forgets the choice when someone then registers without it', () => {
    rememberPlanChoice('pro', local);
    rememberPlanChoice(undefined, local);

    expect(after()).toBe('/pages');
  });
});
