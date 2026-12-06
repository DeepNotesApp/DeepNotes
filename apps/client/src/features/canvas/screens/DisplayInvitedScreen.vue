<template>
  <div style="max-width: 400px">
    You were invited to join the group
    <b>
      {{
        groupName.status === 'success' ? groupName.text : page.knownGroupId
      }}</b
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
import { $quasar } from 'src/core/helpers';
import type { Page } from 'src/features/canvas/page';
import { rejectJoinInvitation } from 'src/features/groups/api/join-invitations/reject';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { asyncDialog, handleError } from 'src/shared/utils/misc';
import { computed } from 'vue';

import AcceptInvitationDialog from './AcceptInvitationDialog.vue';

const page = injectStrict<Page>('page');

const groupName = computed(() => groupNames()(page.knownGroupId).get());

async function _acceptJoinInvitation() {
  $quasar().dialog({
    component: AcceptInvitationDialog,

    componentProps: {
      groupIds: [page.knownGroupId],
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
      groupId: page.knownGroupId,
    });
  } catch (error: any) {
    handleError(error);
  }
}
</script>
