// The page sets its theme with a small inline script before anything paints.
// It cannot import the module in src/shared/theme, so this runs the real script
// from index.html and checks it agrees with that module.
import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

import {
  parseThemePreference,
  resolveTheme,
  THEME_STORAGE_KEY,
} from '../src/shared/theme/theme';

const html = readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map((match) => match[1])
  .find((code) => code.includes(THEME_STORAGE_KEY));

function runInitScript(stored: string | null | 'throws', systemDark: boolean) {
  let isDark: boolean | undefined;

  const fakeWindow = {
    matchMedia: (query: string) => ({
      matches: query === '(prefers-color-scheme: dark)' ? systemDark : false,
    }),
  };
  const fakeDocument = {
    documentElement: {
      classList: {
        toggle: (name: string, force: boolean) => {
          expect(name).toBe('dark');
          isDark = force;
        },
      },
    },
  };
  const fakeStorage = {
    getItem: (key: string) => {
      expect(key).toBe(THEME_STORAGE_KEY);

      if (stored === 'throws') {
        throw new Error('blocked');
      }

      return stored;
    },
  };

  new Function('window', 'document', 'localStorage', script as string)(
    fakeWindow,
    fakeDocument,
    fakeStorage,
  );

  return isDark;
}

describe('inline theme script in index.html', () => {
  it('exists', () => {
    expect(script).toBeTruthy();
  });

  it('agrees with the theme module for every stored value', () => {
    for (const stored of [
      null,
      'light',
      'dark',
      'system',
      'garbage',
      '',
      'throws',
    ] as const) {
      for (const systemDark of [true, false]) {
        const expected =
          resolveTheme(
            parseThemePreference(stored === 'throws' ? null : stored),
            systemDark,
          ) === 'dark';

        expect(
          runInitScript(stored, systemDark),
          `${stored} ${systemDark}`,
        ).toBe(expected);
      }
    }
  });
});
