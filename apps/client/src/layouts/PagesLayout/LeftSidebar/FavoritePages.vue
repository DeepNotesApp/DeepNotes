<template>
  <SidebarSection
    v-model:open="uiStore().favoritePagesExpanded"
    title="Favorites"
  >
    <template #actions>
      <SectionMenu label="Favorite pages options">
        <q-item
          clickable
          :disable="favoritePageIds.length === 0"
          @click="clearFavoritePages"
        >
          <q-item-section avatar>
            <q-icon name="mdi-close" />
          </q-item-section>

          <q-item-section>Clear favorite pages</q-item-section>
        </q-item>
      </SectionMenu>
    </template>

    <PageList
      :page-ids="favoritePageIds"
      empty="No favorite pages."
    />
  </SidebarSection>
</template>

<script setup lang="ts">
import { useRealtimeContext } from 'src/code/areas/realtime/context';
import { usePages } from 'src/code/pages/use-pages';
import { uiStore } from 'src/code/stores';
import { trpcClient } from 'src/code/trpc';
import { asyncDialog, handleError } from 'src/code/utils/misc';
import { computed } from 'vue';

import PageList from './PageList.vue';
import SectionMenu from './SectionMenu.vue';
import SidebarSection from './SidebarSection.vue';

const pages = usePages();

const realtimeCtx = useRealtimeContext();

const favoritePageIds = computed(() =>
  pages.react.favoritePageIds.filter((pageId) =>
    realtimeCtx.hget('page', pageId, 'exists'),
  ),
);

async function clearFavoritePages() {
  try {
    await asyncDialog({
      title: 'Clear favorite pages',
      message: 'Are you sure you want to clear favorite pages?',

      focus: 'cancel',

      cancel: { label: 'No', flat: true, color: 'primary' },
      ok: { label: 'Yes', flat: true, color: 'negative' },
    });

    await trpcClient.users.pages.clearFavoritePages.mutate();

    pages.favoritePageIdsKeepOverride = true;
    pages.react.favoritePageIdsOverride = [];
  } catch (error) {
    handleError(error);
  }
}
</script>
