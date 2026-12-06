<template>
  <!-- Pressing the picture opens it in a viewer that zooms and pans -->
  <img
    v-bind="$attrs"
    :src="src"
    :alt="alt"
    class="expandable-image"
    role="button"
    tabindex="0"
    aria-haspopup="dialog"
    draggable="false"
    @click="show($event.currentTarget as HTMLImageElement)"
    @keydown.enter.prevent="show($event.currentTarget as HTMLImageElement)"
    @keydown.space.prevent="show($event.currentTarget as HTMLImageElement)"
  />

  <!-- Not a Quasar dialog: its scroll lock jumps the page to the top -->
  <Teleport to="body">
    <Transition name="lightbox-fade">
      <ImageLightboxContent
        v-if="size"
        :src="src"
        :alt="alt ?? ''"
        :width="size.width"
        :height="size.height"
        @close="close()"
      />
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { ref } from 'vue';

import ImageLightboxContent from './ImageLightboxContent.vue';

defineOptions({ inheritAttrs: false });

defineProps<{
  src: string;
  alt?: string;
}>();

const size = ref<{ width: number; height: number }>();
let opener: HTMLElement | undefined;

function show(img: HTMLImageElement) {
  // Not loaded yet: there is nothing to enlarge
  if (!img.naturalWidth || !img.naturalHeight) {
    return;
  }

  opener = img;
  size.value = { width: img.naturalWidth, height: img.naturalHeight };
}

function close() {
  size.value = undefined;
  opener?.focus({ preventScroll: true });
}
</script>

<style>
.expandable-image {
  cursor: zoom-in;
}
.expandable-image:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: 2px;
}
</style>
