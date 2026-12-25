<template>
  <PopoverRoot v-model:open="open">
    <PopoverTrigger as-child>
      <slot name="trigger"></slot>
    </PopoverTrigger>

    <PopoverPortal>
      <PopoverContent
        data-density="compact"
        :side="side"
        :align="align"
        :side-offset="offset"
        :collision-padding="8"
        :class="
          cn(
            floatingClasses,
            'max-h-(--reka-popover-content-available-height) max-w-[95vw] overflow-auto',
            $attrs.class as string,
          )
        "
        :style="$attrs.style as StyleValue"
        @click="onClick"
        @close-auto-focus="onCloseAutoFocus"
      >
        <slot></slot>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>

<script setup lang="ts">
import {
  PopoverContent,
  PopoverPortal,
  PopoverRoot,
  PopoverTrigger,
} from 'reka-ui';
import type { StyleValue } from 'vue';

import { cn } from '../utils';
import { floatingClasses } from './surface';

// What opens under a button, whatever it holds: rows to choose from, a palette,
// a form. It closes on Escape, on a press outside, and once a row is chosen.
defineOptions({ inheritAttrs: false });

const open = defineModel<boolean>('open', { default: false });

withDefaults(
  defineProps<{
    side?: 'top' | 'bottom' | 'left' | 'right';
    align?: 'start' | 'center' | 'end';
    offset?: number;
  }>(),
  { side: 'bottom', align: 'start', offset: 4 },
);

function onClick(event: MouseEvent) {
  const chosen = (event.target as Element).closest(
    'a, button, [role="button"], [data-keep-open]',
  );

  // A control that is used in place (the theme's three buttons) stays open:
  // its row says so with `data-keep-open`
  if (
    chosen != null &&
    chosen.closest('[data-keep-open]') == null &&
    !chosen.matches(':disabled, [aria-disabled="true"]')
  ) {
    open.value = false;
  }
}

// The focus goes back to the button, unless what was chosen moved it already
// (to the text being edited, or to a dialog)
function onCloseAutoFocus(event: Event) {
  const focused = document.activeElement;

  if (focused != null && focused !== document.body) {
    event.preventDefault();
  }
}
</script>
