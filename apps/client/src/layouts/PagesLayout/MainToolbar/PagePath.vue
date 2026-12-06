<template>
  <nav
    class="page-path"
    aria-label="Page path"
  >
    <div class="items">
      <template
        v-for="(pageId, index) in appRuntime.pages.react.pathPageIds.slice(
          0,
          appRuntime.pages.react.pageIndex + 1,
        )"
        :key="pageId"
      >
        <q-icon
          v-if="index > 0"
          name="mdi-chevron-right"
          class="separator icon-sm"
        />

        <PagePathItem
          :page-id="pageId"
          :active="index === appRuntime.pages.react.pageIndex"
        />
      </template>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { appRuntime } from 'src/code/app-runtime-state';

import PagePathItem from './PagePathItem.vue';
</script>

<style scoped>
/* The last pages of a long path matter most: the overflow is cut on the left
   (rtl), the items themselves stay left to right */
.page-path {
  flex: 1;
  min-width: 0;
  overflow-x: auto;
  direction: rtl;
  text-align: left;
  scrollbar-width: none;
}
.page-path::-webkit-scrollbar {
  display: none;
}

.items {
  display: inline-flex;
  align-items: center;
  direction: ltr;
  white-space: nowrap;
}

.separator {
  flex: none;
  color: var(--muted-foreground);
}
</style>
