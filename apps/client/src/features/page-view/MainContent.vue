<template>
  <q-page-container
    style="position: absolute; top: 0; right: 0; bottom: 0; left: 0"
  >
    <q-page style="background-color: var(--canvas)">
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
    </q-page>
  </q-page-container>
</template>

<script setup lang="ts">
import { pagesStore } from 'src/core/stores';
import { usePages } from 'src/features/pages/use-pages';

import DisplayPage from './DisplayPage.vue';
import DisplayUI from './overlay/DisplayUI.vue';

const pages = usePages();
</script>
