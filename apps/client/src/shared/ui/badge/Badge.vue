<template>
  <span
    :class="
      cn(
        'inline-flex items-center rounded-full border border-border bg-card px-3 py-1 text-[0.8125rem] text-muted-foreground',
        $attrs.class as string,
      )
    "
  >
    <slot></slot>
  </span>
</template>

<script setup lang="ts">
import { cn } from '../utils';
</script>
