import { describe, expect, it, vi } from 'vitest';

import {
  applyTheme,
  DEFAULT_THEME_PREFERENCE,
  parseThemePreference,
  readStoredPreference,
  resolveTheme,
  storePreference,
  THEME_STORAGE_KEY,
} from '../src/shared/theme/theme';

describe('theme preference', () => {
  it('accepts only known values', () => {
    expect(parseThemePreference('light')).toBe('light');
    expect(parseThemePreference('dark')).toBe('dark');
    expect(parseThemePreference('system')).toBe('system');

    for (const bad of [null, undefined, '', 'Dark', 'blue', 1, {}]) {
      expect(parseThemePreference(bad)).toBe(DEFAULT_THEME_PREFERENCE);
    }
  });

  it('follows the system only when asked to', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('survives storage that throws or is missing', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };

    expect(readStoredPreference(broken)).toBe(DEFAULT_THEME_PREFERENCE);
    expect(readStoredPreference(undefined)).toBe(DEFAULT_THEME_PREFERENCE);
    expect(() => storePreference(broken, 'light')).not.toThrow();
    expect(() => storePreference(undefined, 'light')).not.toThrow();
  });

  it('stores and reads back the choice', () => {
    const data = new Map<string, string>();
    const storage = {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
    };

    storePreference(storage, 'light');

    expect(data.get(THEME_STORAGE_KEY)).toBe('light');
    expect(readStoredPreference(storage)).toBe('light');
  });
});

describe('applyTheme', () => {
  it('sets the root class and Quasar dark mode together', () => {
    const toggle = vi.fn();
    const set = vi.fn();

    applyTheme('dark', {
      root: { classList: { toggle } },
      quasarDark: { set },
    });
    applyTheme('light', {
      root: { classList: { toggle } },
      quasarDark: { set },
    });

    expect(toggle).toHaveBeenNthCalledWith(1, 'dark', true);
    expect(toggle).toHaveBeenNthCalledWith(2, 'dark', false);
    expect(set).toHaveBeenNthCalledWith(1, true);
    expect(set).toHaveBeenNthCalledWith(2, false);
  });
});
