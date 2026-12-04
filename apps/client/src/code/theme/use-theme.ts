import { Dark } from 'quasar';
import { computed, ref } from 'vue';

import {
  applyTheme,
  DEFAULT_THEME_PREFERENCE,
  readStoredPreference,
  resolveTheme,
  storePreference,
  type ThemePreference,
} from './theme';

const preference = ref<ThemePreference>(DEFAULT_THEME_PREFERENCE);
const systemPrefersDark = ref(true);

let started = false;
let currentStorage: Storage | undefined;

function apply() {
  applyTheme(resolveTheme(preference.value, systemPrefersDark.value), {
    root: document.documentElement,
    quasarDark: Dark,
  });
}

// Client only. Call once, before the app mounts (see boot/theme.client.ts).
//
// `storage` must be internals.localStorage: the app removes the global
// `localStorage` after it boots (boot/internals.universal.ts), so reading
// window.localStorage here finds nothing and the saved choice is lost.
export function startTheme(storage: Storage) {
  if (started) {
    return;
  }

  started = true;

  const media = window.matchMedia('(prefers-color-scheme: dark)');

  systemPrefersDark.value = media.matches;
  currentStorage = storage;
  preference.value = readStoredPreference(storage);

  media.addEventListener('change', (event) => {
    systemPrefersDark.value = event.matches;

    apply();
  });

  // Another tab changed the theme
  window.addEventListener('storage', () => {
    preference.value = readStoredPreference(storage);

    apply();
  });

  apply();
}

export function useTheme() {
  return {
    preference: computed(() => preference.value),
    resolved: computed(() =>
      resolveTheme(preference.value, systemPrefersDark.value),
    ),
    setPreference(value: ThemePreference) {
      preference.value = value;

      storePreference(currentStorage, value);

      apply();
    },
  };
}
