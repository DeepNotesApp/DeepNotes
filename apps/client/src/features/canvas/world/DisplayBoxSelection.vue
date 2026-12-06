<template>
  <div
    v-if="boxSelection.active"
    class="box-selection-display"
  >
    <div
      class="box-selection"
      :style="{
        left: `${Math.min(
          boxSelection.displayRect.topLeft.x,
          boxSelection.displayRect.bottomRight.x,
        )}px`,
        top: `${Math.min(
          boxSelection.displayRect.topLeft.y,
          boxSelection.displayRect.bottomRight.y,
        )}px`,
        width: `${Math.abs(boxSelection.displayRect.size.x)}px`,
        height: `${Math.abs(boxSelection.displayRect.size.y)}px`,
      }"
    ></div>
  </div>
</template>

<script setup lang="ts">
import type { Page } from 'src/features/canvas/page';
import { injectStrict } from 'src/shared/utils/inject-strict';

const page = injectStrict<Page>('page');
const boxSelection = page.boxSelection;
</script>

<style scoped>
.box-selection-display {
  position: absolute;

  top: 0;
  right: 0;
  bottom: 0;
  left: 0;

  pointer-events: none;

  transform-origin: top left;
}

.box-selection {
  position: absolute;

  border: 1px solid color-mix(in srgb, var(--primary) 80%, transparent);

  background-color: color-mix(in srgb, var(--primary) 40%, transparent);
}
</style>
