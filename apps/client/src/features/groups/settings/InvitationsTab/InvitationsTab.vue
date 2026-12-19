<template>
  <template v-if="invitationsUserIds.length === 0">
    No group join invitations pending.
  </template>

  <template v-else>
    <div style="display: flex">
      <DeepBtn
        label="Select all"
        color="primary"
        :disable="finalSelectedUserIds.length === invitationsUserIds.length"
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
          :item-ids="invitationsUserIds"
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
                {{ groupInvitationNames()(`${groupId}:${userId}`).get().text }}
              </ListItemLabel>
              <ListItemLabel caption>
                {{
                  rolesMap()[
                    realtimeCtx.hget(
                      'group-join-invitation',
                      `${groupId}:${userId}`,
                      'role',
                    )
                  ]?.name
                }}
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
          label="Cancel"
          color="negative"
          :disable="finalSelectedUserIds.length === 0"
          @click="cancelSelectedInvitations()"
        />
      </div>
    </div>
  </template>

  <Gap style="height: 16px" />

  <DeepBtn
    label="Invite new member"
    color="primary"
    style="width: 180px"
    :disable="
      !rolesMap()[
        realtimeCtx.hget(
          'group-member',
          `${groupId}:${authStore().userId}`,
          'role',
        )
      ]?.permissions.manageLowerRanks
    "
    @click="
      $q.dialog({
        component: InviteUserDialog,

        componentProps: {
          groupId,
        },
      })
    "
  />
</template>

<script setup lang="ts">
import { rolesMap } from '@deeplib/misc';
import { groupInvitationNames } from 'src/core/computed/graph';
import type { RealtimeContext } from 'src/core/realtime/context';
import { authStore, pagesStore } from 'src/core/stores';
import { cancelJoinInvitation } from 'src/features/groups/api/join-invitations/cancel';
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
import InviteUserDialog from './InviteUserDialog.vue';

const groupId = injectStrict<string>('groupId');

const realtimeCtx = injectStrict<RealtimeContext>('realtimeCtx');

const invitationsUserIds = computed(() =>
  Array.from(pagesStore().groups[groupId]?.userIds ?? []).filter(
    (groupMemberId) =>
      realtimeCtx.hget('group', groupId, 'permanent-deletion-date') == null &&
      !!realtimeCtx.hget(
        'group-join-invitation',
        `${groupId}:${groupMemberId}`,
        'exists',
      ),
  ),
);

const baseSelectedUserIds = ref(new Set<string>());

const finalSelectedUserIds = computed(() =>
  invitationsUserIds.value.filter((userId) =>
    baseSelectedUserIds.value.has(userId),
  ),
);

function selectAll() {
  for (const userId of invitationsUserIds.value) {
    baseSelectedUserIds.value.add(userId);
  }
}
function deselectAll() {
  for (const userId of invitationsUserIds.value) {
    baseSelectedUserIds.value.delete(userId);
  }
}

async function cancelSelectedInvitations() {
  try {
    await asyncDialog({
      title: 'Cancel invitation',
      message: 'Are you sure you want to cancel this invitation?',

      focus: 'cancel',

      cancel: { label: 'No', flat: true, color: 'primary' },
      ok: { label: 'Yes', flat: true, color: 'negative' },
    });

    await runBulkAction(
      finalSelectedUserIds.value.slice(),
      async (userId) => {
        await cancelJoinInvitation({
          groupId,
          patientId: userId,
        });
      },
      {
        noun: 'join invitation',
        verb: 'cancel',
        past: 'canceled',
        progress: 'Canceling join invitations...',
      },
      $quasar().notify,
    );

    baseSelectedUserIds.value.clear();
  } catch (error) {
    handleError(error);
  }
}
</script>
