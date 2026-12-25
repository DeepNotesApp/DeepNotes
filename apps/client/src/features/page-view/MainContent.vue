<template>
  <main class="relative isolate min-h-0 flex-1 overflow-hidden bg-canvas">
    <DisplayPage
      v-for="page in pages?.pageCache.react.cache"
      :key="page.id"
      :page="page"
      :style="{
        visibility: page === pages.page ? undefined : 'hidden',
      }"
    />

    <DisplayUI
      v-if="!pagesStore().loading && pages.page != null"
      :page="pages.page"
    />
  </main>
</template>

<script setup lang="ts">
import { pagesStore } from 'src/core/stores';
import { usePages } from 'src/features/pages/use-pages';

import DisplayPage from './DisplayPage.vue';
import DisplayUI from './overlay/DisplayUI.vue';

const pages = usePages();
</script>
