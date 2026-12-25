<template>
  <SelectionList
    :item-ids="invitationsUserIds"
    :selected="baseSelectedUserIds"
    empty="No pending invitations."
  >
    <template #filter>
      <Button
        icon="mdi-account-plus"
        :disabled="
          !rolesMap()[
            realtimeCtx.hget(
              'group-member',
              `${groupId}:${authStore().userId}`,
              'role',
            )
          ]?.permissions.manageLowerRanks
        "
        @click="openDialog(InviteUserDialog, { groupId })"
      >
        Invite member
      </Button>
    </template>

    <template #item="{ itemId }">
      <ListItemSection>
        <ListItemLabel>{{
          groupInvitationNames()(`${groupId}:${itemId}`).get().text
        }}</ListItemLabel>
        <ListItemLabel caption>
          {{
            rolesMap()[
              realtimeCtx.hget(
                'group-join-invitation',
                `${groupId}:${itemId}`,
                'role',
              )
            ]?.name
          }}
        </ListItemLabel>
      </ListItemSection>
    </template>

    <template #actions>
      <Button
        variant="outline"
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
      <Button
        variant="destructive-outline"
        :disabled="finalSelectedUserIds.length === 0"
        @click="cancelSelectedInvitations()"
      >
        Cancel invitation
      </Button>
    </template>
  </SelectionList>
</template>

<script setup lang="ts">
import { rolesMap } from '@deeplib/misc';
import { groupInvitationNames } from 'src/core/computed/graph';
import type { RealtimeContext } from 'src/core/realtime/context';
import { authStore, pagesStore } from 'src/core/stores';
import { cancelJoinInvitation } from 'src/features/groups/api/join-invitations/cancel';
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

async function cancelSelectedInvitations() {
  try {
    await confirmDialog({
      title: 'Cancel invitation',
      message: 'Are you sure you want to cancel this invitation?',
      confirm: 'Cancel invitation',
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
      showToast,
    );

    baseSelectedUserIds.value.clear();
  } catch (error) {
    handleError(error);
  }
}
</script>
