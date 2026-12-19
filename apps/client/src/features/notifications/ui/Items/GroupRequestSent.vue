<template>
  <NotificationItem
    :notification="notification"
    @click="onClick"
  >
    <ListItemLabel>{{ notificationInfo.get()?.message }}</ListItemLabel>

    <ListItemLabel
      v-if="notificationContent.recipientType === 'agent' && canCancelRequest"
      style="text-align: center"
    >
      <DeepBtn
        label="Cancel request"
        color="negative"
        style="margin: 8px"
        @click.stop="_cancelJoinRequest"
      />
    </ListItemLabel>

    <ListItemLabel
      v-if="
        notificationContent.recipientType === 'observer' && canAcceptRequest
      "
      style="text-align: center"
    >
      <DeepBtn
        label="Reject"
        color="negative"
        style="margin: 8px"
        @click.stop="_rejectJoinRequest"
      />

      <DeepBtn
        label="Accept"
        color="positive"
        style="margin: 8px"
        @click.stop="_acceptJoinRequest"
      />
    </ListItemLabel>
  </NotificationItem>
</template>

<script setup lang="ts">
import type { DeepNotesNotification } from '@deeplib/misc';
import { rolesMap } from '@deeplib/misc';
import { createSmartComputed } from '@stdlib/vue';
import type { QMenu } from 'quasar';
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
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import ListItemLabel from 'src/shared/components/list/ListItemLabel.vue';
import { $quasar, router } from 'src/shared/utils/helpers';
import { asyncDialog, handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { computed, inject } from 'vue';

import NotificationItem from '../NotificationItem.vue';

const pages = usePages();
const props = defineProps<{
  notification: DeepNotesNotification;
}>();

const notificationsMenu = inject('notificationsMenu') as Ref<QMenu>;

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

  $quasar().dialog({
    component: GroupSettingsDialog,

    componentProps: {
      groupId: notificationContent.value.groupId,
      initialTab: 'Join requests',
    },
  });

  notificationsMenu.value.hide();
}

async function _cancelJoinRequest() {
  try {
    await asyncDialog({
      title: 'Cancel join request',
      message: 'Are you sure you want to cancel the join request?',

      focus: 'cancel',

      cancel: { label: 'No', flat: true, color: 'primary' },
      ok: { label: 'Yes', flat: true, color: 'negative' },
    });

    await cancelJoinRequest({
      groupId: notificationContent.value.groupId,
    });

    notificationsMenu.value.hide();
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
    await asyncDialog({
      title: 'Reject join request',
      message: 'Are you sure you want to reject the join request?',

      focus: 'cancel',

      cancel: { label: 'No', flat: true, color: 'primary' },
      ok: { label: 'Yes', flat: true, color: 'negative' },
    });

    await rejectJoinRequest({
      groupId: notificationContent.value.groupId,
      patientId: agentId,
    });

    notificationsMenu.value.hide();
  } catch (error) {
    handleError(error);
  }
}

async function _acceptJoinRequest() {
  $quasar()
    .dialog({
      component: AcceptRequestDialog,

      componentProps: {
        groupId: notificationContent.value.groupId,
        userIds: [notificationContent.value.agentId],
      },
    })
    .onDismiss(() => {
      notificationsMenu.value.hide();
    });
}
</script>
