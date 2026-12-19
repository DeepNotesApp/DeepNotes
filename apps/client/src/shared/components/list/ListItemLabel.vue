<template>
  <div
    :class="
      cn(
        'max-w-full leading-[1.2em]! [&+&]:mt-1',
        caption && 'text-xs text-muted-foreground',
        lines != null && 'overflow-hidden',
        $attrs.class as string,
      )
    "
    :style="lineClamp"
  >
    <slot></slot>
  </div>
</template>

<script setup lang="ts">
import { cn } from 'src/shared/ui/utils';
import { computed } from 'vue';

// q-item-label: `caption` is the smaller line under the title, `lines` cuts
// the text after that many lines
const props = defineProps<{ caption?: boolean; lines?: number | string }>();

const lineClamp = computed(() =>
  props.lines == null
    ? undefined
    : {
        display: '-webkit-box',
        WebkitBoxOrient: 'vertical' as const,
        WebkitLineClamp: Number(props.lines),
      },
);
</script>
