<template>
  <RadioGroupRoot
    :model-value="modelValue"
    :aria-label="label"
    orientation="horizontal"
    class="inline-flex w-fit gap-0.5 rounded-md bg-secondary p-0.5"
    @update:model-value="$emit('update:modelValue', $event as T)"
  >
    <RadioGroupItem
      v-for="option in options"
      :key="option.value"
      :value="option.value"
      :aria-label="option.label"
      :title="option.icon == null ? undefined : option.label"
      class="grid h-6 min-w-7 cursor-pointer place-items-center rounded-sm border border-transparent bg-transparent px-1.5 text-xs font-medium text-muted-foreground hover:text-foreground data-[state=checked]:border-border data-[state=checked]:bg-background data-[state=checked]:text-foreground pointer-coarse:h-8 pointer-coarse:min-w-10"
    >
      <component
        :is="option.icon"
        v-if="option.icon != null"
        :size="16"
        :stroke-width="1.75"
      />

      <template v-else>{{ option.text ?? option.label }}</template>
    </RadioGroupItem>
  </RadioGroupRoot>
</template>

<script setup lang="ts" generic="T extends string">
import { RadioGroupItem, RadioGroupRoot } from 'reka-ui';
import type { Component } from 'vue';

// A choice between two to four short options, all in view. For more of them, or
// longer ones, use a SelectField.
defineProps<{
  modelValue: T;
  /** What is being chosen, for screen readers */
  label: string;
  /** `text` or `icon` is what is seen, `label` what it is called */
  options: readonly {
    value: T;
    label: string;
    text?: string;
    icon?: Component;
  }[];
}>();

defineEmits<{ 'update:modelValue': [value: T] }>();
</script>
