<template>
  <SidebarSection
    v-model:open="uiStore().recentPagesExpanded"
    title="Recent"
  >
    <template #actions>
      <SectionMenu label="Recent pages options">
        <q-item
          clickable
          :disable="recentPageIds.length === 0"
          @click="clearRecentPages"
        >
          <q-item-section avatar>
            <q-icon name="mdi-close" />
          </q-item-section>

          <q-item-section>Clear recent pages</q-item-section>
        </q-item>
      </SectionMenu>
    </template>

    <PageList
      :page-ids="recentPageIds"
      empty="No recent pages."
    />
  </SidebarSection>
</template>

<script setup lang="ts">
import { useRealtimeContext } from 'src/core/realtime/context';
import { uiStore } from 'src/core/stores';
import { trpcClient } from 'src/core/trpc';
import { usePages } from 'src/features/pages/use-pages';
import { asyncDialog, handleError } from 'src/shared/utils/misc';
import { computed } from 'vue';

import PageList from './PageList.vue';
import SectionMenu from './SectionMenu.vue';
import SidebarSection from './SidebarSection.vue';

const pages = usePages();

const realtimeCtx = useRealtimeContext();

const recentPageIds = computed(() =>
  pages.react.recentPageIds.filter((pageId) =>
    realtimeCtx.hget('page', pageId, 'exists'),
  ),
);

async function clearRecentPages() {
  try {
    await asyncDialog({
      title: 'Clear recent pages',
      message: 'Are you sure you want to clear recent pages?',

      focus: 'cancel',

      cancel: { label: 'No', flat: true, color: 'primary' },
      ok: { label: 'Yes', flat: true, color: 'negative' },
    });

    await trpcClient.users.pages.clearRecentPages.mutate();

    pages.recentPageIdsKeepOverride = true;
    pages.react.recentPageIdsOverride = [];
  } catch (error) {
    handleError(error);
  }
}
</script>
