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
      @click="show($event)"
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

    <!-- Not a Quasar dialog: its scroll lock jumps the page to the top -->
    <Teleport
      v-if="mounted"
      to="body"
    >
      <Transition name="lightbox-fade">
        <ImageLightboxContent
          v-if="open"
          :src="`${base}-${openTheme}.webp`"
          :alt="alt"
          :width="width"
          :height="height"
          @close="close()"
        />
      </Transition>
    </Teleport>
  </span>
</template>

<script setup lang="ts">
import { Maximize2 } from '@lucide/vue';
import { useMounted } from '@vueuse/core';
import { ref } from 'vue';

import ImageLightboxContent from './ImageLightboxContent.vue';

const THEMES = ['light', 'dark'] as const;

defineProps<{
  /** Path without the theme suffix and extension: `/screenshots/canvas` */
  base: string;
  alt: string;
  width: number;
  height: number;
}>();

// The prerendered HTML has no teleports, and hydrating one that the server
// rendered would not match: it appears once the page is mounted
const mounted = useMounted();

const open = ref(false);
// The theme is read when the viewer opens, so it shows the picture on screen
const openTheme = ref<(typeof THEMES)[number]>('light');

const opener = ref<HTMLElement>();

function show(event: MouseEvent) {
  opener.value = event.currentTarget as HTMLElement;
  openTheme.value = document.documentElement.classList.contains('dark')
    ? 'dark'
    : 'light';
  open.value = true;
}

function close() {
  open.value = false;
  // Back to the picture that was pressed, as a dialog should
  opener.value?.focus({ preventScroll: true });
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
</style>
