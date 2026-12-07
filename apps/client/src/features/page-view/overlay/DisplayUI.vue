<template>
  <!-- Floating over the canvas; the page-wide chrome is in the top bar -->
  <div class="display-ui">
    <ToolbarContent />

    <div class="bottom-row">
      <DisplayUserAvatars />
      <CanvasControls />
    </div>

    <DisplayFindAndReplace />
  </div>

  <DisplayBottomRight />
</template>

<script setup lang="ts">
import ToolbarContent from 'src/features/toolbar/ToolbarContent.vue';

import CanvasControls from './CanvasControls.vue';
import DisplayBottomRight from './DisplayBottomRight.vue';
import DisplayFindAndReplace from './DisplayFindAndReplace.vue';
import DisplayUserAvatars from './DisplayUserAvatars.vue';
</script>

<style lang="scss" scoped>
.display-ui {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;

  pointer-events: none;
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
