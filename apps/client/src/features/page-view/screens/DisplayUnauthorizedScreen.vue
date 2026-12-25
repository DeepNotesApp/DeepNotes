<template>
  <ScreenMessage title="You do not have permission to access this page">
    <template
      v-if="!uiStore().loggedIn"
      #default
    >
      If it was shared with you, log in to see it.
    </template>

    <template
      v-if="!uiStore().loggedIn || canRequest"
      #actions
    >
      <template v-if="!uiStore().loggedIn">
        <Button
          :href="`/login?redirect=${encodeURIComponent($route.fullPath)}`"
        >
          Log in
        </Button>

        <Button
          variant="outline"
          :href="`/register?redirect=${encodeURIComponent($route.fullPath)}`"
        >
          Sign up
        </Button>
      </template>

      <Button
        v-else-if="groupJoinRequestRejected == null"
        @click="openDialog(RequestAccessDialog, { groupId })"
      >
        Request access
      </Button>

      <Button
        v-else-if="groupJoinRequestRejected === false"
        variant="outline"
        @click="_cancelJoinRequest()"
      >
        Cancel request
      </Button>
    </template>
  </ScreenMessage>
</template>

<script setup lang="ts">
import { useRealtimeContext } from 'src/core/realtime/context';
import { authStore, uiStore } from 'src/core/stores';
import { cancelJoinRequest } from 'src/features/groups/api/join-requests/cancel';
import Button from 'src/shared/ui/button/Button.vue';
import { confirmDialog, openDialog } from 'src/shared/ui/dialog';
import { handleError } from 'src/shared/utils/misc';
import { computed } from 'vue';

import RequestAccessDialog from './RequestAccessDialog.vue';
import ScreenMessage from './ScreenMessage.vue';

const props = defineProps<{ groupId: string }>();

const realtimeCtx = useRealtimeContext();

const groupJoinRequestRejected = computed(() =>
  realtimeCtx.hget(
    'group-join-request',
    `${props.groupId}:${authStore().userId}`,
    'rejected',
  ),
);

const canRequest = computed(
  () =>
    !realtimeCtx.loading &&
    !realtimeCtx.hget('group', props.groupId, 'is-personal') &&
    realtimeCtx.hget('group', props.groupId, 'are-join-requests-allowed'),
);

async function _cancelJoinRequest() {
  try {
    await confirmDialog({
      title: 'Cancel join request',
      message: 'Are you sure you want to cancel your join request?',
      confirm: 'Cancel request',
    });

    await cancelJoinRequest({
      groupId: props.groupId,
    });
  } catch (error) {
    handleError(error);
  }
}
</script>
