<template>
  <!--
    The page is prerendered without knowing the visitor's theme, so both
    pictures are in the HTML and the `.dark` class on <html> picks one with CSS.
    Lazy loading never fetches an image that is display:none, so only the
    picture of the active theme is downloaded.
    Pressing the picture opens it in a viewer that zooms and pans.
  -->
  <span class="themed-image">
    <button
      type="button"
      class="open"
      aria-haspopup="dialog"
      :aria-label="`Enlarge image: ${alt}`"
      @click="show()"
    >
      <img
        v-for="theme in THEMES"
        :key="theme"
        :class="`themed-image-${theme}`"
        :src="`${base}-${theme}.webp`"
        :alt="alt"
        :width="width"
        :height="height"
        loading="lazy"
        decoding="async"
        draggable="false"
      />

      <span
        class="hint"
        aria-hidden="true"
      >
        <Maximize2 :size="16" />
      </span>
    </button>

    <q-dialog
      v-model="open"
      maximized
      transition-show="fade"
      transition-hide="fade"
      class="image-lightbox"
    >
      <ImageLightboxContent
        :src="`${base}-${openTheme}.webp`"
        :alt="alt"
        :width="width"
        :height="height"
        @close="open = false"
      />
    </q-dialog>
  </span>
</template>

<script setup lang="ts">
import { Maximize2 } from '@lucide/vue';

import ImageLightboxContent from './ImageLightboxContent.vue';

const THEMES = ['light', 'dark'] as const;

defineProps<{
  /** Path without the theme suffix and extension: `/screenshots/canvas` */
  base: string;
  alt: string;
  width: number;
  height: number;
}>();

const open = ref(false);
// The theme is read when the viewer opens, so it shows the picture on screen
const openTheme = ref<(typeof THEMES)[number]>('light');

function show() {
  openTheme.value = document.documentElement.classList.contains('dark')
    ? 'dark'
    : 'light';
  open.value = true;
}
</script>

<!-- Not scoped: the `.dark` ancestor lives outside this component, and Vue's
     scoped `:global(.dark) .x` compiles to a bare `.dark` rule that hid <html> -->
<style>
.themed-image {
  display: block;
}
.themed-image .open {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  cursor: zoom-in;
}
.themed-image .open:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: -2px;
}
.themed-image img {
  display: block;
  width: 100%;
  height: auto;
}
.themed-image .themed-image-dark,
.dark .themed-image .themed-image-light {
  display: none;
}
.dark .themed-image .themed-image-dark {
  display: block;
}

.themed-image .hint {
  position: absolute;
  right: 12px;
  bottom: 12px;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: color-mix(in srgb, var(--background) 85%, transparent);
  color: var(--foreground);
  opacity: 0;
  transition: opacity 0.15s;
  pointer-events: none;
}
.themed-image .open:hover .hint,
.themed-image .open:focus-visible .hint {
  opacity: 1;
}
/* No hover on a touch screen: the hint is always there */
@media (hover: none) {
  .themed-image .hint {
    opacity: 1;
  }
}

/* The viewer is its own black layer: no card around it */
.image-lightbox .q-dialog__inner--maximized > div {
  background: transparent;
  box-shadow: none;
}
</style>
