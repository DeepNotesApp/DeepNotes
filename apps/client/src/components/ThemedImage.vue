<template>
  <!--
    The page is prerendered without knowing the visitor's theme, so both
    pictures are in the HTML and the `.dark` class on <html> picks one with CSS.
    Lazy loading never fetches an image that is display:none, so only the
    picture of the active theme is downloaded.
  -->
  <span class="themed-image">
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
  </span>
</template>

<script setup lang="ts">
const THEMES = ['light', 'dark'] as const;

defineProps<{
  /** Path without the theme suffix and extension: `/screenshots/canvas` */
  base: string;
  alt: string;
  width: number;
  height: number;
}>();
</script>

<!-- Not scoped: the `.dark` ancestor lives outside this component, and Vue's
     scoped `:global(.dark) .x` compiles to a bare `.dark` rule that hid <html> -->
<style>
.themed-image {
  display: block;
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
</style>
