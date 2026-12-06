<template>
  <!-- Floating over the canvas; the page-wide chrome is in the top bar -->
  <div class="display-ui">
    <ToolbarContent />

    <CanvasControls />

    <DisplayFindAndReplace />
  </div>

  <DisplayMobileAltBtn />
  <DisplayUserAvatars />
  <DisplayBottomRight />
</template>

<script setup lang="ts">
import ToolbarContent from 'src/features/toolbar/ToolbarContent.vue';

import CanvasControls from './CanvasControls.vue';
import DisplayBottomRight from './DisplayBottomRight.vue';
import DisplayFindAndReplace from './DisplayFindAndReplace.vue';
import DisplayMobileAltBtn from './DisplayMobileAltBtn.vue';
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
</style>
