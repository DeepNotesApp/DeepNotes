<template>
  <SelectionList
    :item-ids="requestGroupsIds"
    :selected="baseSelectedGroupIds"
    empty="No pending requests."
  >
    <template #item="{ itemId }">
      <ListItemSection>
        <ListItemLabel>{{ groupNames()(itemId).get().text }}</ListItemLabel>
      </ListItemSection>
    </template>

    <template #actions>
      <Button
        variant="destructive-outline"
        :disabled="finalSelectedGroupIds.length === 0"
        @click="cancelSelectedRequests()"
      >
        Cancel request{{ pluralS(finalSelectedGroupIds.length) }}
      </Button>
      <Button
        variant="outline"
        :disabled="activeGroupId == null"
        @click="goToMainPage"
      >
        Go to main page
      </Button>
    </template>
  </SelectionList>
</template>

<script setup lang="ts">
import { pluralS } from '@stdlib/misc';
import { groupNames } from 'src/core/computed/graph';
import type { RealtimeContext } from 'src/core/realtime/context';
import { authStore } from 'src/core/stores';
import { cancelJoinRequest } from 'src/features/groups/api/join-requests/cancel';
import { usePages } from 'src/features/pages/use-pages';
import Button from 'src/shared/ui/button/Button.vue';
import { confirmDialog } from 'src/shared/ui/dialog';
import type Dialog from 'src/shared/ui/dialog/Dialog.vue';
import ListItemLabel from 'src/shared/ui/list/ListItemLabel.vue';
import ListItemSection from 'src/shared/ui/list/ListItemSection.vue';
import SelectionList from 'src/shared/ui/list/SelectionList.vue';
import { showToast } from 'src/shared/ui/toast';
import { runBulkAction } from 'src/shared/utils/bulk-action';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError, isCtrlDown } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { computed, ref } from 'vue';

const pages = usePages();

const dialog = injectStrict<Ref<InstanceType<typeof Dialog>>>('dialog');

const groupIds = injectStrict<Ref<string[]>>('groupIds');

const realtimeCtx = injectStrict<RealtimeContext>('realtimeCtx');

const requestGroupsIds = computed(() =>
  groupIds.value.filter(
    (groupId) =>
      realtimeCtx.hget('group', groupId, 'permanent-deletion-date') == null &&
      realtimeCtx.hget(
        'group-join-request',
        `${groupId}:${authStore().userId}`,
        'rejected',
      ) === false,
  ),
);

const baseSelectedGroupIds = ref(new Set<string>());

const finalSelectedGroupIds = computed(() =>
  requestGroupsIds.value.filter((groupId) =>
    baseSelectedGroupIds.value.has(groupId),
  ),
);

const activeGroupId = computed(() => {
  if (finalSelectedGroupIds.value.length !== 1) {
    return null;
  }

  return finalSelectedGroupIds.value[0];
});

async function cancelSelectedRequests() {
  try {
    await confirmDialog({
      title: 'Cancel requests',
      message: 'Are you sure you want to cancel the selected join requests?',
      confirm: 'Cancel requests',
    });

    await runBulkAction(
      finalSelectedGroupIds.value.slice(),
      async (groupId) => {
        await cancelJoinRequest({
          groupId,
        });
      },
      {
        noun: 'join request',
        verb: 'cancel',
        past: 'canceled',
        progress: 'Canceling join requests...',
      },
      showToast,
    );

    baseSelectedGroupIds.value.clear();
  } catch (error) {
    handleError(error);
  }
}

async function goToMainPage(event: MouseEvent) {
  const groupId = activeGroupId.value;

  if (groupId == null) {
    return;
  }

  await pages.goToGroup(groupId, {
    openInNewTab: isCtrlDown(event),
  });

  dialog.value.ok();
}
</script>
