<template>
  <slot v-if="mounted"></slot>

  <slot
    v-else
    name="placeholder"
  ></slot>
</template>

<script setup lang="ts">
import { useMounted } from '@vueuse/core';

// For what only the browser knows (the saved theme): the prerendered page has
// the placeholder, which hydrates as it is and is then replaced
const mounted = useMounted();
</script>
