<template>
  <TooltipRoot
    v-model:open="open"
    :disable-closing-trigger="onPress"
  >
    <!-- Whatever is in the slot: one element, or a component with one -->
    <TooltipTrigger
      as-child
      @click="onPress && (open = true)"
    >
      <slot></slot>
    </TooltipTrigger>

    <TooltipPortal v-if="text">
      <TooltipContent
        :side="side"
        :side-offset="6"
        :collision-padding="8"
        class="pointer-events-none z-(--z-overlay) max-w-60 rounded-md bg-foreground px-2 py-1 text-center text-xs/normal font-medium whitespace-pre-line text-background select-none"
      >
        {{ text }}
      </TooltipContent>
    </TooltipPortal>
  </TooltipRoot>
</template>

<script setup lang="ts">
import {
  TooltipContent,
  TooltipPortal,
  TooltipRoot,
  TooltipTrigger,
} from 'reka-ui';
import { ref } from 'vue';

withDefaults(
  defineProps<{
    /** A `\n` starts a new line. Nothing is shown without a text. */
    text?: string;
    side?: 'top' | 'bottom' | 'left' | 'right';
    /** Also shown when pressed, for what does nothing else when it is */
    onPress?: boolean;
  }>(),
  { side: 'top' },
);

const open = ref(false);
</script>
