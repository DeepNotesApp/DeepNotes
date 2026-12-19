<template>
  <!-- Only while there is a selection: pages are added from a page's menu -->
  <SidebarSection
    v-if="selectedPageIds.length > 0"
    v-model:open="uiStore().selectedPagesExpanded"
    title="Selected"
  >
    <template #actions>
      <SectionMenu label="Selected pages options">
        <ListItem
          clickable
          @click="movePages(pages, selectedPageIds)"
        >
          <ListItemSection avatar>
            <AppIcon name="mdi-file-move" />
          </ListItemSection>

          <ListItemSection>Move selection</ListItemSection>
        </ListItem>

        <ListItem
          clickable
          @click="deletePages(selectedPageIds)"
        >
          <ListItemSection avatar>
            <AppIcon name="mdi-trash-can" />
          </ListItemSection>

          <ListItemSection>Delete selection</ListItemSection>
        </ListItem>

        <ListItem
          clickable
          @click="pageSelectionStore().selectedPages.clear()"
        >
          <ListItemSection avatar>
            <AppIcon name="mdi-selection-remove" />
          </ListItemSection>

          <ListItemSection>Clear selection</ListItemSection>
        </ListItem>
      </SectionMenu>
    </template>

    <PageList
      :page-ids="selectedPageIds"
      empty="No pages selected."
    />
  </SidebarSection>
</template>

<script setup lang="ts">
import { useRealtimeContext } from 'src/core/realtime/context';
import { uiStore } from 'src/core/stores';
import { usePages } from 'src/features/pages/use-pages';
import AppIcon from 'src/shared/components/AppIcon.vue';
import ListItem from 'src/shared/components/list/ListItem.vue';
import ListItemSection from 'src/shared/components/list/ListItemSection.vue';
import { pageSelectionStore } from 'src/stores/page-selection';
import { computed } from 'vue';

import { deletePages, movePages } from '../pages/bulk-actions';
import PageList from './PageList.vue';
import SectionMenu from './SectionMenu.vue';
import SidebarSection from './SidebarSection.vue';

const pages = usePages();
const realtimeCtx = useRealtimeContext();

const selectedPageIds = computed(() =>
  Array.from(pageSelectionStore().selectedPages).filter((pageId) =>
    realtimeCtx.hget('page', pageId, 'exists'),
  ),
);
</script>
