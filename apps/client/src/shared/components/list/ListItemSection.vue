<template>
  <div
    :class="
      cn(
        'flex flex-col justify-center',
        avatar
          ? 'w-auto max-w-full min-w-0 shrink-0 grow-0 basis-auto items-start px-2 text-muted-foreground'
          : side
          ? 'w-auto max-w-full min-w-0 shrink-0 grow-0 basis-auto items-end pl-4 text-muted-foreground'
          : 'w-auto max-w-full min-w-0 shrink grow-10000 basis-0',
        $attrs.class as string,
      )
    "
  >
    <slot></slot>
  </div>
</template>

<script setup lang="ts">
import { cn } from 'src/shared/ui/utils';

// q-item-section: `avatar` is the icon before the text, `side` what comes after
defineProps<{ avatar?: boolean; side?: boolean }>();
</script>
