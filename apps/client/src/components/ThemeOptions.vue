<template>
  <q-item
    v-for="option in OPTIONS"
    :key="option.value"
    clickable
    v-close-popup
    :active="theme.preference.value === option.value"
    @click="theme.setPreference(option.value)"
  >
    <q-item-section avatar>
      <component
        :is="option.icon"
        :size="18"
        :stroke-width="1.75"
      />
    </q-item-section>

    <q-item-section>{{ option.label }}</q-item-section>

    <q-item-section
      v-if="theme.preference.value === option.value"
      side
    >
      <q-icon name="mdi-check" />
    </q-item-section>
  </q-item>
</template>

<script setup lang="ts">
import { Monitor, Moon, Sun } from '@lucide/vue';
import type { ThemePreference } from 'src/code/theme/theme';
import { useTheme } from 'src/code/theme/use-theme';

// The choices of the theme, as menu items: the toggle in the bars and the
// account menu show the same ones
const OPTIONS: { value: ThemePreference; label: string; icon: unknown }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

const theme = useTheme();
</script>
