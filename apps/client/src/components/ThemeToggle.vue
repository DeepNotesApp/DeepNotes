<template>
  <button
    type="button"
    class="theme-toggle"
    :title="`Theme: ${label} (click to change)`"
    :aria-label="`Theme: ${label}. Click to change.`"
    @click="cycle"
  >
    <component
      :is="icon"
      :size="20"
      :stroke-width="1.75"
    />
  </button>
</template>

<script setup lang="ts">
import { Monitor, Moon, Sun } from '@lucide/vue';
import type { ThemePreference } from 'src/code/theme/theme';
import { useTheme } from 'src/code/theme/use-theme';

const ORDER: ThemePreference[] = ['light', 'dark', 'system'];

const theme = useTheme();

const icon = computed(
  () => ({ light: Sun, dark: Moon, system: Monitor })[theme.preference.value],
);
const label = computed(() => theme.preference.value);

function cycle() {
  const next =
    ORDER[(ORDER.indexOf(theme.preference.value) + 1) % ORDER.length];

  theme.setPreference(next);
}
</script>

<style scoped>
.theme-toggle {
  display: grid;
  place-items: center;
  flex: none;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: var(--radius);
  background: transparent;
  color: var(--muted-foreground);
  cursor: pointer;
}
.theme-toggle:hover {
  background: var(--secondary);
  color: var(--foreground);
}
.theme-toggle:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: 2px;
}
</style>
