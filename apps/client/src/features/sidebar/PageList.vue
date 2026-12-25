<template>
  <div class="page-list">
    <div
      v-if="pageIds.length === 0"
      class="empty"
    >
      {{ empty }}
    </div>

    <PageItem
      v-for="pageId in pageIds"
      :key="pageId"
      icon
      :page-id="pageId"
      :active="pageId === pages.react.pageId"
      prefer="absolute"
      group-first
    >
      <ListItemSection side>
        <PagePopupOptions :page-id="pageId" />
      </ListItemSection>
    </PageItem>
  </div>
</template>

<script setup lang="ts">
import PageItem from 'src/features/pages/ui/PageItem.vue';
import PagePopupOptions from 'src/features/pages/ui/PagePopupOptions.vue';
import { usePages } from 'src/features/pages/use-pages';
import ListItemSection from 'src/shared/ui/list/ListItemSection.vue';

const pages = usePages();

defineProps<{
  pageIds: string[];
  // What to say when there is nothing to list
  empty: string;
}>();
</script>

<style scoped>
/* A little taller than the default dense row */
.page-list :deep(.page-item) {
  padding-top: 6px;
  padding-bottom: 6px;
}
.empty {
  padding: 4px 8px;
  color: var(--muted-foreground);
  font-size: var(--text-sm);
}
</style>
