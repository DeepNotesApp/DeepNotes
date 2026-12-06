<template>
  <div
    class="theme-segments"
    role="radiogroup"
    aria-label="Theme"
  >
    <button
      v-for="option in OPTIONS"
      :key="option.value"
      type="button"
      role="radio"
      class="segment"
      :class="{ on: theme.preference.value === option.value }"
      :aria-checked="theme.preference.value === option.value"
      :aria-label="option.label"
      :title="option.label"
      @click.stop="theme.setPreference(option.value)"
    >
      <component
        :is="option.icon"
        :size="16"
        :stroke-width="1.75"
      />
    </button>
  </div>
</template>

<script setup lang="ts">
import { Monitor, Moon, Sun } from '@lucide/vue';
import type { ThemePreference } from 'src/shared/theme/theme';
import { useTheme } from 'src/shared/theme/use-theme';

// The three themes as one inline control: no submenu to open, so it works the
// same with a mouse and a finger
const OPTIONS: { value: ThemePreference; label: string; icon: unknown }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

const theme = useTheme();
</script>

<style scoped>
.theme-segments {
  display: inline-flex;
  padding: 2px;
  gap: 2px;
  border-radius: var(--radius);
  background: var(--hover);
}

.segment {
  display: grid;
  place-items: center;
  width: 28px;
  height: 24px;
  border: 0;
  border-radius: calc(var(--radius) - 2px);
  background: transparent;
  color: var(--muted-foreground);
  cursor: pointer;
}
.segment:hover {
  color: var(--foreground);
}
.segment.on {
  background: var(--background);
  color: var(--foreground);
  box-shadow: 0 0 0 1px var(--border);
}
</style>
