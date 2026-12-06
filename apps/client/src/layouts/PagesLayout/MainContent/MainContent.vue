<template>
  <q-page-container
    style="position: absolute; top: 0; right: 0; bottom: 0; left: 0"
  >
    <q-page style="background-color: var(--canvas)">
      <DisplayPage
        v-for="page in appRuntime.pages?.pageCache.react.cache"
        :key="page.id"
        :page="page"
        :style="{
          visibility:
            page === appRuntime.pages.react.page ? undefined : 'hidden',
        }"
      />

      <DisplayUI v-if="!pagesStore().loading" />
    </q-page>
  </q-page-container>
</template>

<script setup lang="ts">
import { appRuntime } from 'src/code/app-runtime-state';

import DisplayPage from './DisplayPage/DisplayPage.vue';
import DisplayUI from './DisplayUI/DisplayUI.vue';
</script>
