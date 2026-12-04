<template>
  <!-- A mask, so the logo takes the text color of either theme -->
  <span
    class="brand-logo"
    role="img"
    aria-label="DeepNotes"
    :style="{ '--size': `${size}px`, '--logo': `url(${logoUrl})` }"
  ></span>
</template>

<script setup lang="ts">
import logoUrl from 'assets/white-logo-outline.webp';

withDefaults(defineProps<{ size?: number }>(), { size: 36 });
</script>

<style scoped>
.brand-logo {
  display: inline-block;
  flex: none;
  width: var(--size);
  height: var(--size);
  background-color: currentColor;
  mask: var(--logo) center / contain no-repeat;
  -webkit-mask: var(--logo) center / contain no-repeat;
}
</style>
