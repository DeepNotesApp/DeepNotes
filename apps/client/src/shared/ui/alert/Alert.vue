<template>
  <div
    :class="
      cn(
        'rounded-md border px-3 py-2.5 text-sm leading-snug',
        variant === 'destructive'
          ? 'border-destructive/40 bg-destructive/10 text-destructive'
          : 'border-border bg-muted text-muted-foreground',
      )
    "
  >
    <slot></slot>
  </div>
</template>

<script setup lang="ts">
import { cn } from '../utils';

withDefaults(defineProps<{ variant?: 'default' | 'destructive' }>(), {
  variant: 'default',
});
</script>
