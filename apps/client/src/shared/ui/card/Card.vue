<template>
  <component
    :is="as"
    :class="
      cn(
        'rounded-lg border border-border bg-card p-6 text-card-foreground',
        $attrs.class as string,
      )
    "
  >
    <slot></slot>
  </component>
</template>

<script setup lang="ts">
import { cn } from '../utils';

withDefaults(defineProps<{ as?: string }>(), { as: 'div' });
</script>
