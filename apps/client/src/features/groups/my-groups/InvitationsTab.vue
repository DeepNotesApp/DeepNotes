<template>
  <SelectionList
    :item-ids="invitationGroupsIds"
    :selected="baseSelectedGroupIds"
    empty="No pending invitations."
  >
    <template #item="{ itemId }">
      <ListItemSection>
        <ListItemLabel>{{ groupNames()(itemId).get().text }}</ListItemLabel>
        <ListItemLabel caption>
          {{
            rolesMap()[
              realtimeCtx.hget(
                'group-join-invitation',
                `${itemId}:${authStore().userId}`,
                'role',
              )
            ]?.name
          }}
        </ListItemLabel>
      </ListItemSection>
    </template>

    <template #actions>
      <Button
        :disabled="finalSelectedGroupIds.length === 0"
        @click="acceptSelectedInvitations()"
      >
        Accept
      </Button>
      <Button
        variant="outline"
        :disabled="finalSelectedGroupIds.length === 0"
        @click="rejectSelectedInvitations()"
      >
        Reject
      </Button>
      <Button
        variant="ghost"
        :disabled="activeGroupId == null"
        @click="goToMainPage"
      >
        Go to main page
      </Button>
    </template>
  </SelectionList>
</template>

<script setup lang="ts">
import { rolesMap } from '@deeplib/misc';
import { groupNames } from 'src/core/computed/graph';
import type { RealtimeContext } from 'src/core/realtime/context';
import { authStore } from 'src/core/stores';
import { rejectJoinInvitation } from 'src/features/groups/api/join-invitations/reject';
import AcceptInvitationDialog from 'src/features/groups/my-groups/AcceptInvitationDialog.vue';
import { usePages } from 'src/features/pages/use-pages';
import Button from 'src/shared/ui/button/Button.vue';
import { confirmDialog, openDialog } from 'src/shared/ui/dialog';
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

const invitationGroupsIds = computed(() =>
  groupIds.value.filter(
    (groupId) =>
      realtimeCtx.hget('group', groupId, 'permanent-deletion-date') == null &&
      !!realtimeCtx.hget(
        'group-join-invitation',
        `${groupId}:${authStore().userId}`,
        'exists',
      ),
  ),
);

const baseSelectedGroupIds = ref(new Set<string>());

const finalSelectedGroupIds = computed(() =>
  invitationGroupsIds.value.filter((groupId) =>
    baseSelectedGroupIds.value.has(groupId),
  ),
);

const activeGroupId = computed(() => {
  if (finalSelectedGroupIds.value.length !== 1) {
    return null;
  }

  return finalSelectedGroupIds.value[0];
});

async function acceptSelectedInvitations() {
  openDialog(AcceptInvitationDialog, {
    groupIds: finalSelectedGroupIds.value.slice(),
  });
}
async function rejectSelectedInvitations() {
  try {
    await confirmDialog({
      title: 'Reject invitations',
      message: 'Are you sure you want to reject the selected join invitations?',
      confirm: 'Reject',
    });

    await runBulkAction(
      finalSelectedGroupIds.value.slice(),
      async (groupId) => {
        await rejectJoinInvitation({ groupId });
      },
      {
        noun: 'join invitation',
        verb: 'reject',
        past: 'rejected',
        progress: 'Rejecting join invitations...',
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
