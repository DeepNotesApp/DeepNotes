<template>
  <template v-if="region.type === 'page'">
    <!-- Centerer -->

    <div class="dom-centerer">
      <!-- Viewbox -->

      <div
        class="dom-viewbox"
        :style="{
          transform:
            `scale(${page.camera.zoom}) ` +
            `translate(${-page.camera.pos.x}px, ${-page.camera.pos.y}px)`,
        }"
        v-bind="$attrs"
      >
        <slot></slot>
      </div>
    </div>
  </template>

  <div
    v-else
    style="
      pointer-events: auto;
      width: 0;
      height: 0;

      isolation: isolate;
    "
    v-bind="$attrs"
  >
    <slot></slot>
  </div>
</template>

<script lang="ts">
export default {
  inheritAttrs: false,
};
</script>

<script setup lang="ts">
import type { Page } from 'src/features/canvas/page';
import type { PageRegion } from 'src/features/canvas/regions/region';
import { injectStrict } from 'src/shared/utils/inject-strict';

defineProps<{
  region: PageRegion;
}>();

const page = injectStrict<Page>('page');
</script>

<style scoped>
.dom-centerer {
  position: absolute;

  left: 50%;
  top: 50%;
}

.dom-viewbox {
  position: relative;

  width: 0;
  height: 0;

  pointer-events: auto;

  isolation: isolate;
}
</style>
