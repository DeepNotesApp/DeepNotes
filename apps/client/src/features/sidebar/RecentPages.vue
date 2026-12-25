<template>
  <SidebarSection
    v-model:open="uiStore().recentPagesExpanded"
    title="Recent"
  >
    <template #actions>
      <SectionMenu label="Recent pages options">
        <ListItem
          clickable
          :disabled="recentPageIds.length === 0"
          @click="clearRecentPages"
        >
          <ListItemSection avatar>
            <AppIcon name="mdi-close" />
          </ListItemSection>

          <ListItemSection>Clear recent pages</ListItemSection>
        </ListItem>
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
import AppIcon from 'src/shared/components/AppIcon.vue';
import { confirmDialog } from 'src/shared/ui/dialog';
import ListItem from 'src/shared/ui/list/ListItem.vue';
import ListItemSection from 'src/shared/ui/list/ListItemSection.vue';
import { handleError } from 'src/shared/utils/misc';
import { computed } from 'vue';

import PageList from './PageList.vue';
import SectionMenu from './SectionMenu.vue';
import SidebarSection from './SidebarSection.vue';

const pages = usePages();

const realtimeCtx = useRealtimeContext();

const recentPageIds = computed(() =>
  pages.recents.ids.filter((pageId) =>
    realtimeCtx.hget('page', pageId, 'exists'),
  ),
);

async function clearRecentPages() {
  try {
    await confirmDialog({
      title: 'Clear recent pages',
      message: 'Are you sure you want to clear recent pages?',
      confirm: 'Clear',
    });

    await trpcClient.users.pages.clearRecentPages.mutate();

    pages.recents.clear();
  } catch (error) {
    handleError(error);
  }
}
</script>
