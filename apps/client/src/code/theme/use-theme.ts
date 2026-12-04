import { Dark } from 'quasar';
import { computed, ref } from 'vue';

import {
  applyTheme,
  readStoredPreference,
  resolveTheme,
  storePreference,
  type ThemePreference,
} from './theme';

const preference = ref<ThemePreference>('dark');
const systemPrefersDark = ref(true);

let started = false;

function apply() {
  applyTheme(resolveTheme(preference.value, systemPrefersDark.value), {
    root: document.documentElement,
    quasarDark: Dark,
  });
}

// Client only. Call once, before the app mounts (see boot/theme.client.ts).
export function startTheme() {
  if (started) {
    return;
  }

  started = true;

  const media = window.matchMedia('(prefers-color-scheme: dark)');

  systemPrefersDark.value = media.matches;
  preference.value = readStoredPreference(window.localStorage);

  media.addEventListener('change', (event) => {
    systemPrefersDark.value = event.matches;

    apply();
  });

  // Another tab changed the theme
  window.addEventListener('storage', () => {
    preference.value = readStoredPreference(window.localStorage);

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

      storePreference(window.localStorage, value);

      apply();
    },
  };
}
