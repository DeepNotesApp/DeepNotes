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
          visibility: page === pages.react.page ? undefined : 'hidden',
        }"
      />

      <DisplayUI v-if="!pagesStore().loading" />
    </q-page>
  </q-page-container>
</template>

<script setup lang="ts">
import { usePages } from 'src/code/pages/use-pages';
import { pagesStore } from 'src/code/stores';

import DisplayPage from './DisplayPage/DisplayPage.vue';
import DisplayUI from './DisplayUI/DisplayUI.vue';

const pages = usePages();
</script>
