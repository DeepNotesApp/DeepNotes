<template>
  <template v-if="requestsUserIds.length === 0">
    No group join requests available.
  </template>

  <template v-else>
    <div style="display: flex">
      <DeepBtn
        label="Select all"
        color="primary"
        :disable="finalSelectedUserIds.length === requestsUserIds.length"
        @click="selectAll()"
      />

      <Gap style="width: 16px" />

      <DeepBtn
        label="Clear selection"
        color="primary"
        :disable="finalSelectedUserIds.length === 0"
        @click="deselectAll()"
      />
    </div>

    <Gap style="height: 16px" />

    <div style="flex: 1; height: 0; display: flex">
      <div style="flex: 1">
        <Checklist
          :item-ids="requestsUserIds"
          :selected-item-ids="baseSelectedUserIds"
          @select="(pageId) => baseSelectedUserIds.add(pageId)"
          @unselect="(pageId) => baseSelectedUserIds.delete(pageId)"
          style="
            border-radius: 10px;
            padding: 0;
            overflow-y: auto;
            max-height: 100%;
            background-color: var(--secondary);
          "
        >
          <template #item="{ itemId: userId }">
            <ListItemSection>
              <ListItemLabel>
                {{ groupRequestNames()(`${groupId}:${userId}`).get().text }}
              </ListItemLabel>
            </ListItemSection>
          </template>
        </Checklist>
      </div>

      <Gap style="width: 16px" />

      <div
        style="flex: none; width: 200px; display: flex; flex-direction: column"
      >
        <DeepBtn
          label="Show user details"
          color="primary"
          :disable="finalSelectedUserIds.length !== 1"
          @click="
            $q.dialog({
              component: GroupMemberDetailsDialog,

              componentProps: {
                groupId: groupId,
                userId: finalSelectedUserIds[0],
              },
            })
          "
        />

        <Gap style="height: 16px" />

        <DeepBtn
          label="Accept"
          color="positive"
          :disable="!canManageSelected"
          @click="
            () => {
              $q.dialog({
                component: AcceptRequestDialog,

                componentProps: {
                  groupId,
                  userIds: finalSelectedUserIds,
                },
              });
            }
          "
        />

        <Gap style="height: 16px" />

        <DeepBtn
          label="Reject"
          color="negative"
          :disable="!canManageSelected"
          @click="rejectSelectedRequests()"
        />
      </div>
    </div>
  </template>
</template>

<script setup lang="ts">
import { rolesMap } from '@deeplib/misc';
import { groupRequestNames } from 'src/core/computed/graph';
import type { RealtimeContext } from 'src/core/realtime/context';
import { authStore, pagesStore } from 'src/core/stores';
import { rejectJoinRequest } from 'src/features/groups/api/join-requests/reject';
import Checklist from 'src/shared/components/Checklist.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import ListItemLabel from 'src/shared/components/list/ListItemLabel.vue';
import ListItemSection from 'src/shared/components/list/ListItemSection.vue';
import { runBulkAction } from 'src/shared/utils/bulk-action';
import { $quasar } from 'src/shared/utils/helpers';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { asyncDialog, handleError } from 'src/shared/utils/misc';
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

function selectAll() {
  for (const userId of requestsUserIds.value) {
    baseSelectedUserIds.value.add(userId);
  }
}
function deselectAll() {
  for (const userId of requestsUserIds.value) {
    baseSelectedUserIds.value.delete(userId);
  }
}

async function rejectSelectedRequests() {
  try {
    await asyncDialog({
      title: 'Reject request(s)',
      message: 'Are you sure you want to reject the selected join requests?',

      focus: 'cancel',

      cancel: { label: 'No', flat: true, color: 'primary' },
      ok: { label: 'Yes', flat: true, color: 'negative' },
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
      $quasar().notify,
    );

    baseSelectedUserIds.value.clear();
  } catch (error) {
    handleError(error);
  }
}
</script>
