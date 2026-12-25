<template>
  <SelectionList
    :item-ids="requestsUserIds"
    :selected="baseSelectedUserIds"
    empty="No pending requests."
  >
    <template #item="{ itemId }">
      <ListItemSection>
        <ListItemLabel>{{
          groupRequestNames()(`${groupId}:${itemId}`).get().text
        }}</ListItemLabel>
      </ListItemSection>
    </template>

    <template #actions>
      <Button
        :disabled="!canManageSelected"
        @click="
          openDialog(AcceptRequestDialog, {
            groupId,
            userIds: finalSelectedUserIds,
          })
        "
      >
        Accept
      </Button>
      <Button
        variant="outline"
        :disabled="!canManageSelected"
        @click="rejectSelectedRequests()"
      >
        Reject
      </Button>
      <Button
        variant="ghost"
        :disabled="finalSelectedUserIds.length !== 1"
        @click="
          openDialog(GroupMemberDetailsDialog, {
            groupId,
            userId: finalSelectedUserIds[0],
          })
        "
      >
        User details
      </Button>
    </template>
  </SelectionList>
</template>

<script setup lang="ts">
import { rolesMap } from '@deeplib/misc';
import { groupRequestNames } from 'src/core/computed/graph';
import type { RealtimeContext } from 'src/core/realtime/context';
import { authStore, pagesStore } from 'src/core/stores';
import { rejectJoinRequest } from 'src/features/groups/api/join-requests/reject';
import Button from 'src/shared/ui/button/Button.vue';
import { confirmDialog, openDialog } from 'src/shared/ui/dialog';
import ListItemLabel from 'src/shared/ui/list/ListItemLabel.vue';
import ListItemSection from 'src/shared/ui/list/ListItemSection.vue';
import SelectionList from 'src/shared/ui/list/SelectionList.vue';
import { showToast } from 'src/shared/ui/toast';
import { runBulkAction } from 'src/shared/utils/bulk-action';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError } from 'src/shared/utils/misc';
import { computed, ref } from 'vue';

import GroupMemberDetailsDialog from '../GroupMemberDetailsDialog.vue';
import AcceptRequestDialog from './AcceptRequestDialog.vue';

const groupId = injectStrict<string>('groupId');

const realtimeCtx = injectStrict<RealtimeContext>('realtimeCtx');

const canManageSelected = computed(() => {
  if (finalSelectedUserIds.value.length === 0) {
    return false;
  }

  const selfGroupRole = realtimeCtx.hget(
    'group-member',
    `${groupId}:${authStore().userId}`,
    'role',
  );

  return rolesMap()[selfGroupRole]?.permissions.manageLowerRanks;
});

const requestsUserIds = computed(() =>
  Array.from(pagesStore().groups[groupId]?.userIds ?? []).filter(
    (groupMemberId) =>
      realtimeCtx.hget(
        'group-join-request',
        `${groupId}:${groupMemberId}`,
        'rejected',
      ) === false,
  ),
);

const baseSelectedUserIds = ref(new Set<string>());

const finalSelectedUserIds = computed(() =>
  requestsUserIds.value.filter((userId) =>
    baseSelectedUserIds.value.has(userId),
  ),
);

async function rejectSelectedRequests() {
  try {
    await confirmDialog({
      title: 'Reject requests',
      message: 'Are you sure you want to reject the selected join requests?',
      confirm: 'Reject',
    });

    await runBulkAction(
      finalSelectedUserIds.value.slice(),
      async (userId) => {
        await rejectJoinRequest({
          groupId,
          patientId: userId,
        });
      },
      {
        noun: 'join request',
        verb: 'reject',
        past: 'rejected',
        progress: 'Rejecting join requests...',
      },
      showToast,
    );

    baseSelectedUserIds.value.clear();
  } catch (error) {
    handleError(error);
  }
}
</script>
