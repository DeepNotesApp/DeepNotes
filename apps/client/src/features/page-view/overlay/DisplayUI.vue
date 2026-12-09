<template>
  <!-- Floating over the canvas; the page-wide chrome is in the top bar -->
  <div class="display-ui">
    <ToolbarContent :page="page" />

    <div class="bottom-row">
      <DisplayUserAvatars :page="page" />
      <CanvasControls :page="page" />
    </div>

    <DisplayFindAndReplace :page="page" />
  </div>

  <DisplayBottomRight :page="page" />
</template>

<script setup lang="ts">
import type { Page } from 'src/features/canvas/page';
import ToolbarContent from 'src/features/toolbar/ToolbarContent.vue';

import CanvasControls from './CanvasControls.vue';
import DisplayBottomRight from './DisplayBottomRight.vue';
import DisplayFindAndReplace from './DisplayFindAndReplace.vue';
import DisplayUserAvatars from './DisplayUserAvatars.vue';

defineProps<{ page: Page }>();
</script>

<style lang="scss" scoped>
.display-ui {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;

  pointer-events: none;

  /* Explicit, so that it never depends on paint order: the canvas below
     stacks its notes up to 2147483647, and iOS Safari lets those through
     once a pan promotes the transformed canvas to its own GPU layer */
  z-index: var(--z-toolbar);
}

.bottom-row {
  position: absolute;
  left: 16px;
  right: 12px;
  bottom: 12px;

  display: flex;
  align-items: flex-end;
  gap: 8px;
}
</style>
