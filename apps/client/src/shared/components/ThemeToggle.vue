<template>
  <Tooltip
    :text="`Theme: ${current.label}`"
    side="bottom"
  >
    <button
      v-bind="$attrs"
      type="button"
      class="theme-toggle"
      :aria-label="`Theme: ${current.label}. Click to change.`"
      @click="theme.setPreference(next.value)"
    >
      <component
        :is="current.icon"
        :size="18"
        :stroke-width="1.75"
      />
    </button>
  </Tooltip>
</template>

<script setup lang="ts">
import { Monitor, Moon, Sun } from '@lucide/vue';
import type { ThemePreference } from 'src/shared/theme/theme';
import { useTheme } from 'src/shared/theme/use-theme';
import { Tooltip } from 'src/shared/ui/tooltip';
import { computed } from 'vue';

// One button that goes through the three choices on each click. The icon is
// the choice itself ("System" shows a monitor, not what it resolved to)
const ORDER: { value: ThemePreference; label: string; icon: unknown }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

defineOptions({ inheritAttrs: false });

const theme = useTheme();

const index = computed(() =>
  Math.max(
    0,
    ORDER.findIndex((option) => option.value === theme.preference.value),
  ),
);
const current = computed(() => ORDER[index.value]);
const next = computed(() => ORDER[(index.value + 1) % ORDER.length]);
</script>

<style scoped>
.theme-toggle {
  display: grid;
  place-items: center;
  flex: none;
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: var(--radius);
  background: transparent;
  color: var(--foreground);
  cursor: pointer;
}
.theme-toggle:hover {
  background: var(--hover);
}
</style>
