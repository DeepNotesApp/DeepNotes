<template>
  <nav
    class="page-path"
    aria-label="Page path"
  >
    <div class="items">
      <template
        v-for="(pageId, index) in pages.path.ids.slice(
          0,
          pages.react.pageIndex + 1,
        )"
        :key="pageId"
      >
        <AppIcon
          v-if="index > 0"
          name="mdi-chevron-right"
          class="separator text-base/none"
        />

        <PagePathItem
          :page-id="pageId"
          :active="index === pages.react.pageIndex"
        />
      </template>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { usePages } from 'src/features/pages/use-pages';
import AppIcon from 'src/shared/components/AppIcon.vue';

import PagePathItem from './PagePathItem.vue';

const pages = usePages();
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
