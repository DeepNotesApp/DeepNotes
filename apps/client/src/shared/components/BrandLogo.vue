<template>
  <!-- A mask, so the logo is black or white with the theme -->
  <span
    class="brand-logo"
    role="img"
    aria-label="DeepNotes"
    :style="{ '--size': `${size}px`, '--logo': `url(${logoUrl})` }"
  ></span>
</template>

<script setup lang="ts">
import logoUrl from 'src/assets/white-logo-outline.webp';

withDefaults(defineProps<{ size?: number }>(), { size: 36 });
</script>

<style scoped>
.brand-logo {
  display: inline-block;
  flex: none;
  width: var(--size);
  height: var(--size);
  /* Black on light, white on dark: never the accent of the surrounding link */
  background-color: var(--foreground);
  mask: var(--logo) center / contain no-repeat;
  -webkit-mask: var(--logo) center / contain no-repeat;
}
</style>
