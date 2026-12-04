<template>
  <button
    type="button"
    class="theme-toggle"
    aria-label="Change theme"
    :style="{ '--size': `${size}px` }"
  >
    <component
      :is="icon"
      :size="18"
      :stroke-width="1.75"
    />

    <q-tooltip
      anchor="bottom middle"
      self="top middle"
      :offset="[0, 6]"
    >
      Theme
    </q-tooltip>

    <q-menu
      anchor="bottom right"
      self="top right"
      :offset="[0, 6]"
    >
      <q-list style="min-width: 160px">
        <ThemeOptions />
      </q-list>
    </q-menu>
  </button>
</template>

<script setup lang="ts">
import { Moon, Sun } from '@lucide/vue';
import { useTheme } from 'src/code/theme/use-theme';

import ThemeOptions from './ThemeOptions.vue';

withDefaults(defineProps<{ size?: number }>(), { size: 36 });

const theme = useTheme();

// Shows the theme in use, so it also says what "System" resolved to
const icon = computed(() => (theme.resolved.value === 'dark' ? Moon : Sun));
</script>

<style scoped>
.theme-toggle {
  display: grid;
  place-items: center;
  flex: none;
  width: var(--size);
  height: var(--size);
  border: 0;
  border-radius: var(--radius);
  background: transparent;
  color: var(--muted-foreground);
  cursor: pointer;
}
.theme-toggle:hover {
  background: var(--hover);
  color: var(--foreground);
}
</style>
