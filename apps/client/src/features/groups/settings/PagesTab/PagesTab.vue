<template>
  <SelectionList
    :item-ids="finalPageIds"
    :selected="baseSelectedPageIds"
    empty="No pages."
    :item-props="
      (pageId) => ({
        class: isDeleted(pageId) ? 'text-destructive' : undefined,
      })
    "
  >
    <template #filter>
      <Checkbox
        v-model="showDeletedPages"
        label="Show deleted pages"
      />
    </template>

    <template #item="{ itemId }">
      <ListItemSection>
        <ListItemLabel>{{
          getPageTitle(itemId, { prefer: 'absolute' }).text
        }}</ListItemLabel>
      </ListItemSection>
    </template>

    <template #end>
      <LoadMore
        :load="loadMore"
        :disabled="!hasMorePages"
      />
    </template>

    <template #actions>
      <Button
        variant="outline"
        :disabled="finalSelectedPageIds.length !== 1"
        @click="goToPage(finalSelectedPageIds[0])"
      >
        Go to page
      </Button>
      <Button
        variant="outline"
        :disabled="
          finalSelectedPageIds.length === 0 || !permissions?.editGroupSettings
        "
        @click="movePages"
      >
        Move
      </Button>
      <Button
        variant="outline"
        :disabled="
          finalSelectedPageIds.length === 0 || !permissions?.editGroupSettings
        "
        @click="addToSelection"
      >
        Add to selection
      </Button>
      <Button
        variant="destructive-outline"
        :disabled="
          finalSelectedPageIds.length === 0 || !permissions?.editGroupPages
        "
        @click="deletePages"
      >
        Delete
      </Button>
    </template>
  </SelectionList>
</template>

<script setup lang="ts">
import { rolesMap } from '@deeplib/misc';
import type { RealtimeContext } from 'src/core/realtime/context';
import { authStore } from 'src/core/stores';
import { trpcClient } from 'src/core/trpc';
import {
  deletePages as deletePagesAction,
  movePages as movePagesAction,
} from 'src/features/pages/bulk-actions';
import { getPageTitle } from 'src/features/pages/page-title';
import { usePages } from 'src/features/pages/use-pages';
import Button from 'src/shared/ui/button/Button.vue';
import type Dialog from 'src/shared/ui/dialog/Dialog.vue';
import Checkbox from 'src/shared/ui/form/Checkbox.vue';
import ListItemLabel from 'src/shared/ui/list/ListItemLabel.vue';
import ListItemSection from 'src/shared/ui/list/ListItemSection.vue';
import LoadMore from 'src/shared/ui/list/LoadMore.vue';
import SelectionList from 'src/shared/ui/list/SelectionList.vue';
import { showToast } from 'src/shared/ui/toast';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError } from 'src/shared/utils/misc';
import { pageSelectionStore } from 'src/stores/page-selection';
import type { Ref } from 'vue';
import { computed, ref } from 'vue';

const pages = usePages();

const dialog = injectStrict<Ref<InstanceType<typeof Dialog>>>('dialog');

const groupId = injectStrict<string>('groupId');

const realtimeCtx = injectStrict<RealtimeContext>('realtimeCtx');

const basePageIds = injectStrict<Ref<Set<string>>>('pageIds');

const isDeleted = (pageId: string) =>
  realtimeCtx.hget('page', pageId, 'permanent-deletion-date') != null;

const permissions = computed(
  () =>
    rolesMap()[
      realtimeCtx.hget(
        'group-member',
        `${groupId}:${authStore().userId}`,
        'role',
      )
    ]?.permissions,
);

const finalPageIds = computed(() =>
  Array.from(basePageIds.value).filter(
    (pageId) =>
      realtimeCtx.hget('page', pageId, 'exists') &&
      (showDeletedPages.value || !isDeleted(pageId)),
  ),
);

const hasMorePages = injectStrict<Ref<boolean>>('hasMorePages');

const baseSelectedPageIds = ref(new Set<string>());
const finalSelectedPageIds = computed(() =>
  finalPageIds.value.filter((pageId) => baseSelectedPageIds.value.has(pageId)),
);

const showDeletedPages = ref(false);

async function loadMore() {
  try {
    const response = await trpcClient.groups.getPages.query({
      groupId,

      lastPageId: Array.from(basePageIds.value).at(-1),
    });

    response.pageIds.forEach((pageId) => basePageIds.value.add(pageId));
    hasMorePages.value = response.hasMore;
  } catch (error) {
    handleError(error);

    hasMorePages.value = false;
  }
}

async function goToPage(pageId: string) {
  await pages.goToPage(pageId);

  dialog.value.ok();
}

function movePages() {
  return movePagesAction(pages, finalSelectedPageIds.value, { groupId });
}

function deletePages() {
  return deletePagesAction(finalSelectedPageIds.value);
}

function addToSelection() {
  for (const selectedPageId of finalSelectedPageIds.value) {
    pageSelectionStore().selectedPages.add(selectedPageId);
  }

  showToast({
    message: 'Pages added to selection.',
    type: 'positive',
  });
}
</script>
