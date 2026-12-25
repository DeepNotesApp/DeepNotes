<template>
  <SegmentedControl
    :model-value="theme.preference.value"
    label="Theme"
    :options="OPTIONS"
    @update:model-value="theme.setPreference($event)"
  />
</template>

<script setup lang="ts">
import { Monitor, Moon, Sun } from '@lucide/vue';
import { useTheme } from 'src/shared/theme/use-theme';
import SegmentedControl from 'src/shared/ui/form/SegmentedControl.vue';

// The three themes as one inline control: no submenu to open, so it works the
// same with a mouse and a finger
const OPTIONS = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
] as const;

const theme = useTheme();
</script>
