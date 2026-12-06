<template>
  <div style="max-width: 400px">
    You were invited to join the group
    <b> {{ groupName.status === 'success' ? groupName.text : groupId }}</b
    >.
  </div>

  <Gap style="height: 20px" />

  <DeepBtn
    label="Accept invitation"
    color="positive"
    @click="_acceptJoinInvitation()"
  />

  <Gap style="height: 16px" />

  <DeepBtn
    label="Reject invitation"
    color="negative"
    @click="_rejectJoinInvitation()"
  />
</template>

<script setup lang="ts">
import { groupNames } from 'src/core/computed/graph';
import { rejectJoinInvitation } from 'src/features/groups/api/join-invitations/reject';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import { $quasar } from 'src/shared/utils/helpers';
import { asyncDialog, handleError } from 'src/shared/utils/misc';
import { computed } from 'vue';

import AcceptInvitationDialog from '../../groups/my-groups/AcceptInvitationDialog.vue';

const props = defineProps<{ groupId: string }>();

const groupName = computed(() => groupNames()(props.groupId).get());

async function _acceptJoinInvitation() {
  $quasar().dialog({
    component: AcceptInvitationDialog,

    componentProps: {
      groupIds: [props.groupId],
    },
  });
}

async function _rejectJoinInvitation() {
  try {
    await asyncDialog({
      title: 'Reject invitation',
      message: 'Are you sure you want to reject the invitation?',

      focus: 'cancel',

      cancel: { label: 'No', flat: true, color: 'primary' },
      ok: { label: 'Yes', flat: true, color: 'negative' },
    });

    await rejectJoinInvitation({
      groupId: props.groupId,
    });
  } catch (error: any) {
    handleError(error);
  }
}
</script>
