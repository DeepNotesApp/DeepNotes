<template>
  <LoadingOverlay
    :frame-style="{
      height: `min(100%, calc(100vh - ${2 * uiStore().headerHeight}px))`,
    }"
  />
</template>

<script setup lang="ts">
import { uiStore } from 'src/core/stores';
import LoadingOverlay from 'src/shared/components/LoadingOverlay.vue';
</script>
