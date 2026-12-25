<template>
  <ScreenMessage title="You were invited to a group">
    Join
    <b class="text-foreground">{{
      groupName.status === 'success' ? groupName.text : groupId
    }}</b>
    to see this page.

    <template #actions>
      <Button @click="_acceptJoinInvitation()"> Accept invitation </Button>

      <Button
        variant="outline"
        @click="_rejectJoinInvitation()"
      >
        Reject invitation
      </Button>
    </template>
  </ScreenMessage>
</template>

<script setup lang="ts">
import { groupNames } from 'src/core/computed/graph';
import { rejectJoinInvitation } from 'src/features/groups/api/join-invitations/reject';
import Button from 'src/shared/ui/button/Button.vue';
import { confirmDialog, openDialog } from 'src/shared/ui/dialog';
import { handleError } from 'src/shared/utils/misc';
import { computed } from 'vue';

import AcceptInvitationDialog from '../../groups/my-groups/AcceptInvitationDialog.vue';
import ScreenMessage from './ScreenMessage.vue';

const props = defineProps<{ groupId: string }>();

const groupName = computed(() => groupNames()(props.groupId).get());

async function _acceptJoinInvitation() {
  openDialog(AcceptInvitationDialog, {
    groupIds: [props.groupId],
  });
}

async function _rejectJoinInvitation() {
  try {
    await confirmDialog({
      title: 'Reject invitation',
      message: 'Are you sure you want to reject the invitation?',
      confirm: 'Reject',
    });

    await rejectJoinInvitation({
      groupId: props.groupId,
    });
  } catch (error) {
    handleError(error);
  }
}
</script>
