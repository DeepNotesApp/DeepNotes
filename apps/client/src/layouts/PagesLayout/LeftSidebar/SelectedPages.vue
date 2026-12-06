<template>
  <!-- Only while there is a selection: pages are added from a page's menu -->
  <SidebarSection
    v-if="selectedPageIds.length > 0"
    v-model:open="uiStore().selectedPagesExpanded"
    title="Selected"
  >
    <template #actions>
      <SectionMenu label="Selected pages options">
        <q-item
          clickable
          @click="movePages(pages, selectedPageIds)"
        >
          <q-item-section avatar>
            <q-icon name="mdi-file-move" />
          </q-item-section>

          <q-item-section>Move selection</q-item-section>
        </q-item>

        <q-item
          clickable
          @click="deletePages(selectedPageIds)"
        >
          <q-item-section avatar>
            <q-icon name="mdi-trash-can" />
          </q-item-section>

          <q-item-section>Delete selection</q-item-section>
        </q-item>

        <q-item
          clickable
          @click="pageSelectionStore().selectedPages.clear()"
        >
          <q-item-section avatar>
            <q-icon name="mdi-selection-remove" />
          </q-item-section>

          <q-item-section>Clear selection</q-item-section>
        </q-item>
      </SectionMenu>
    </template>

    <PageList
      :page-ids="selectedPageIds"
      empty="No pages selected."
    />
  </SidebarSection>
</template>

<script setup lang="ts">
import { useRealtimeContext } from 'src/code/areas/realtime/context';
import { usePages } from 'src/code/pages/use-pages';
import { uiStore } from 'src/code/stores';
import { pageSelectionStore } from 'src/stores/page-selection';
import { computed } from 'vue';

import PageList from './PageList.vue';
import SectionMenu from './SectionMenu.vue';
import { deletePages, movePages } from './selected-pages-actions';
import SidebarSection from './SidebarSection.vue';

const pages = usePages();
const realtimeCtx = useRealtimeContext();

const selectedPageIds = computed(() =>
  Array.from(pageSelectionStore().selectedPages).filter((pageId) =>
    realtimeCtx.hget('page', pageId, 'exists'),
  ),
);
</script>
