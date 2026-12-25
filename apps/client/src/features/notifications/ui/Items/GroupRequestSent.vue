<template>
  <NotificationItem
    :notification="notification"
    @click="onClick"
  >
    <ListItemLabel>{{ notificationInfo.get()?.message }}</ListItemLabel>

    <ListItemLabel
      v-if="notificationContent.recipientType === 'agent' && canCancelRequest"
      class="mt-2 flex justify-end gap-2"
    >
      <Button
        variant="destructive-outline"
        @click.stop="_cancelJoinRequest"
      >
        Cancel request
      </Button>
    </ListItemLabel>

    <ListItemLabel
      v-if="
        notificationContent.recipientType === 'observer' && canAcceptRequest
      "
      class="mt-2 flex justify-end gap-2"
    >
      <Button
        variant="destructive-outline"
        @click.stop="_rejectJoinRequest"
      >
        Reject
      </Button>

      <Button @click.stop="_acceptJoinRequest"> Accept </Button>
    </ListItemLabel>
  </NotificationItem>
</template>

<script setup lang="ts">
import type { DeepNotesNotification } from '@deeplib/misc';
import { rolesMap } from '@deeplib/misc';
import { createSmartComputed } from '@stdlib/vue';
import { openNotification } from 'src/core/notification-content';
import type { RealtimeContext } from 'src/core/realtime/context';
import { authStore } from 'src/core/stores';
import { userSession } from 'src/core/user-session';
import { cancelJoinRequest } from 'src/features/groups/api/join-requests/cancel';
import { rejectJoinRequest } from 'src/features/groups/api/join-requests/reject';
import GroupSettingsDialog from 'src/features/groups/settings/GroupSettingsDialog.vue';
import AcceptRequestDialog from 'src/features/groups/settings/RequestsTab/AcceptRequestDialog.vue';
import { getGroupRequestSentNotificationInfo } from 'src/features/notifications/group-request-sent';
import { usePages } from 'src/features/pages/use-pages';
import Button from 'src/shared/ui/button/Button.vue';
import { confirmDialog, openDialog } from 'src/shared/ui/dialog';
import ListItemLabel from 'src/shared/ui/list/ListItemLabel.vue';
import { router } from 'src/shared/utils/helpers';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError } from 'src/shared/utils/misc';
import { computed, inject } from 'vue';

import NotificationItem from '../NotificationItem.vue';

const pages = usePages();
const props = defineProps<{
  notification: DeepNotesNotification;
}>();

const closeNotifications = injectStrict<() => void>('closeNotifications');

const realtimeCtx = inject('realtimeCtx') as RealtimeContext;

const canCancelRequest = computed(
  () =>
    realtimeCtx.hget(
      'group-join-request',
      `${notificationContent.value.groupId}:${authStore().userId}`,
      'rejected',
    ) === false,
);

const canAcceptRequest = computed(() => {
  const rejected = realtimeCtx.hget(
    'group-join-request',
    `${notificationContent.value.groupId}:${notificationContent.value.agentId}`,
    'rejected',
  );

  const selfGroupRole = realtimeCtx.hget(
    'group-member',
    `${notificationContent.value.groupId}:${authStore().userId}`,
    'role',
  );

  return (
    notificationContent.value.agentId != null &&
    rejected === false &&
    rolesMap()[selfGroupRole]?.permissions.manageLowerRanks
  );
});

const notificationContent = computed(() =>
  openNotification(props.notification, (sealed) =>
    userSession.keyPair.decrypt(sealed),
  ),
);

const notificationInfo = createSmartComputed({
  get: () =>
    getGroupRequestSentNotificationInfo(notificationContent.value, pages),
});

async function onClick() {
  await router().push(`/groups/${notificationContent.value.groupId}`);

  openDialog(GroupSettingsDialog, {
    groupId: notificationContent.value.groupId,
    initialTab: 'Join requests',
  });

  closeNotifications();
}

async function _cancelJoinRequest() {
  try {
    await confirmDialog({
      title: 'Cancel join request',
      message: 'Are you sure you want to cancel the join request?',
      confirm: 'Cancel request',
    });

    await cancelJoinRequest({
      groupId: notificationContent.value.groupId,
    });

    closeNotifications();
  } catch (error) {
    handleError(error);
  }
}

async function _rejectJoinRequest() {
  const { agentId } = notificationContent.value;

  if (agentId == null) {
    return;
  }

  try {
    await confirmDialog({
      title: 'Reject join request',
      message: 'Are you sure you want to reject the join request?',
      confirm: 'Reject',
    });

    await rejectJoinRequest({
      groupId: notificationContent.value.groupId,
      patientId: agentId,
    });

    closeNotifications();
  } catch (error) {
    handleError(error);
  }
}

async function _acceptJoinRequest() {
  openDialog(AcceptRequestDialog, {
    groupId: notificationContent.value.groupId,
    userIds: [notificationContent.value.agentId],
  }).onDismiss(() => {
    closeNotifications();
  });
}
</script>
