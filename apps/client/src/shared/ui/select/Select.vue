<template>
  <!-- The same box as Input; a native select, so every phone shows its own picker -->
  <select
    v-model="model"
    :class="
      cn(
        'h-11 w-full min-w-0 rounded-md border border-input bg-background px-3 text-base! text-foreground transition-colors hover:border-muted-foreground focus:border-ring focus:outline-1 focus:outline-ring',
        $attrs.class as string,
      )
    "
  >
    <option value="">{{ placeholder }}</option>

    <option
      v-for="option in options"
      :key="option.value"
      :value="option.value"
    >
      {{ option.label }}
    </option>
  </select>
</template>

<script setup lang="ts">
import { cn } from '../utils';

const model = defineModel<string>({ required: true });

defineProps<{
  options: readonly { value: string; label: string }[];
  /** What the empty choice says */
  placeholder: string;
}>();
</script>
