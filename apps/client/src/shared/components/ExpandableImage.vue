<template>
  <!-- One root element (like ThemedImage): a fragment of a button and a teleport is
       what the server's HTML and the browser's first render disagreed on -->
  <span class="expandable">
    <!--
    Pressing the picture opens it in a viewer that zooms and pans. The control
    is a real button around the picture (an <img> may not take a button role),
    named by what the picture shows.
  -->
    <button
      type="button"
      class="expandable-image"
      aria-haspopup="dialog"
      :aria-label="`Enlarge image: ${alt}`"
      @click="show()"
    >
      <img
        ref="img"
        :src="src"
        :alt="alt"
        :width="width"
        :height="height"
        loading="lazy"
        decoding="async"
        draggable="false"
      />
    </button>

    <!-- Not a Quasar dialog: its scroll lock jumps the page to the top -->
    <Teleport to="body">
      <Transition name="lightbox-fade">
        <ImageLightboxContent
          v-if="size"
          :src="src"
          :alt="alt"
          :width="size.width"
          :height="size.height"
          @close="close()"
        />
      </Transition>
    </Teleport>
  </span>
</template>

<script setup lang="ts">
import { ref } from 'vue';

import ImageLightboxContent from './ImageLightboxContent.vue';

defineProps<{
  src: string;
  /** What the picture shows: required, it is the picture's text for search engines and screen readers */
  alt: string;
  /** The picture's own size: the page keeps its room before it loads */
  width: number;
  height: number;
}>();

const img = ref<HTMLImageElement>();

const size = ref<{ width: number; height: number }>();
let opener: HTMLElement | undefined;

function show() {
  const element = img.value;

  // Not loaded yet: there is nothing to enlarge
  if (!element?.naturalWidth || !element.naturalHeight) {
    return;
  }

  opener = element.parentElement ?? element;
  size.value = {
    width: element.naturalWidth,
    height: element.naturalHeight,
  };
}

function close() {
  size.value = undefined;
  opener?.focus({ preventScroll: true });
}
</script>

<style>
.expandable {
  display: block;
}
.expandable-image {
  display: block;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  cursor: zoom-in;
}
.expandable-image:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: 2px;
}
.expandable-image img {
  display: block;
  max-width: 100%;
  height: auto;
}
</style>
