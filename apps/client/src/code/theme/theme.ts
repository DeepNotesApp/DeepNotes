// Theme logic with no Vue or DOM dependency, so it can be tested on its own.
//
// Keep the inline script in index.html in step with resolveTheme/readPreference:
// it runs before the page paints, and test/theme-init.spec.ts checks they agree.

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'deepnotes-theme';

// Stays 'dark' until every screen has a finished light theme. Then it becomes
// 'system'.
export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'dark';

export function parseThemePreference(value: unknown): ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system'
    ? value
    : DEFAULT_THEME_PREFERENCE;
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ResolvedTheme {
  if (preference === 'system') {
    return systemPrefersDark ? 'dark' : 'light';
  }

  return preference;
}

// What applying a theme touches, as small interfaces so tests can fake them
export interface ThemeTargets {
  root: { classList: { toggle(name: string, force: boolean): unknown } };
  quasarDark?: { set(value: boolean): unknown };
}

export function applyTheme(theme: ResolvedTheme, targets: ThemeTargets) {
  targets.root.classList.toggle('dark', theme === 'dark');
  targets.quasarDark?.set(theme === 'dark');
}

export function readStoredPreference(
  storage: Pick<Storage, 'getItem'> | undefined,
): ThemePreference {
  try {
    return parseThemePreference(storage?.getItem(THEME_STORAGE_KEY));
  } catch {
    // Storage can throw (blocked cookies, private mode)
    return DEFAULT_THEME_PREFERENCE;
  }
}

export function storePreference(
  storage: Pick<Storage, 'setItem'> | undefined,
  preference: ThemePreference,
) {
  try {
    storage?.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // The choice then only lasts for this visit
  }
}
