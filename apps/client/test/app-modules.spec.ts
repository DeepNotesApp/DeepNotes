import { readdirSync, readFileSync, statSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

import { isPublicPath, needsAppModules } from '../src/core/app-modules';

describe('which pages skip the editor stack', () => {
  it('lets the public pages skip it', () => {
    for (const p of [
      '/',
      '/help',
      '/help/creating-group',
      '/download',
      '/whitepaper',
      '/articles/comparing-obsidian',
      '/privacy-policy',
      '/terms-of-service',
    ]) {
      expect(isPublicPath(p), p).toBe(true);
    }
  });

  it('loads it for everything else, including look-alike paths', () => {
    for (const p of [
      '/pages/abc',
      '/pages',
      '/login',
      '/register',
      '/account/general',
      '/groups/x',
      '/subscribed',
      '/pricing',
      '/pricing/x',
      '/pricingx',
      '/helper',
      '/nope',
    ]) {
      expect(isPublicPath(p), p).toBe(false);
    }
  });
});

it('always loads them for a logged-in user', () => {
  expect(needsAppModules('/', true)).toBe(true);
  expect(needsAppModules('/', false)).toBe(false);
  expect(needsAppModules('/pricing', false)).toBe(true);
});

// The modules the router loads on demand must not come back through a static
// import: that would put them in the first load of every page again.
it('keeps the editor stack out of static imports', () => {
  const lazy =
    /(boot\/(tiptap|syncedstore|prosemirror)\.client|['"]\.\/tiptap\.client)/;

  function files(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const full = path.join(dir, name);

      return statSync(full).isDirectory()
        ? files(full)
        : /\.(ts|vue)$/.test(name)
        ? [full]
        : [];
    });
  }

  const offenders = files(path.resolve(__dirname, '../src')).filter((file) =>
    readFileSync(file, 'utf8')
      .split('\n')
      .some(
        (line) =>
          /^\s*(import|export)\b(?!\s+type\b)[^(]*from/.test(line) &&
          lazy.test(line),
      ),
  );

  expect(offenders).toEqual([]);

  const config = readFileSync(
    path.resolve(__dirname, '../quasar.config.js'),
    'utf8',
  );

  expect(config).not.toMatch(
    /path: '(tiptap|syncedstore|prosemirror)\.client'/,
  );
});
