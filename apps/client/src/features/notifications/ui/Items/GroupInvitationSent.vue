<template>
  <NotificationItem
    :notification="notification"
    @click="onClick"
  >
    <ListItemLabel>{{ notificationInfo.get()?.message }}</ListItemLabel>

    <ListItemLabel
      v-if="
        notificationContent.recipientType === 'agent' && canCancelInvitation
      "
      class="mt-2 flex justify-end gap-2"
    >
      <Button
        variant="destructive-outline"
        @click.stop="_cancelJoinInvitation"
      >
        Cancel invitation
      </Button>
    </ListItemLabel>

    <ListItemLabel
      v-if="
        notificationContent.recipientType === 'target' && canAcceptInvitation
      "
      class="mt-2 flex justify-end gap-2"
    >
      <Button
        variant="destructive-outline"
        @click.stop="_rejectJoinInvitation"
      >
        Reject
      </Button>

      <Button @click.stop="_acceptJoinInvitation"> Accept </Button>
    </ListItemLabel>
  </NotificationItem>
</template>

<script setup lang="ts">
import type { DeepNotesNotification } from '@deeplib/misc';
import { canManageRole } from '@deeplib/misc';
import { createSmartComputed } from '@stdlib/vue';
import { appRuntime } from 'src/core/app-runtime-state';
import { openNotification } from 'src/core/notification-content';
import type { RealtimeContext } from 'src/core/realtime/context';
import { authStore } from 'src/core/stores';
import { userSession } from 'src/core/user-session';
import { cancelJoinInvitation } from 'src/features/groups/api/join-invitations/cancel';
import { rejectJoinInvitation } from 'src/features/groups/api/join-invitations/reject';
import AcceptInvitationDialog from 'src/features/groups/my-groups/AcceptInvitationDialog.vue';
import GroupSettingsDialog from 'src/features/groups/settings/GroupSettingsDialog.vue';
import { getGroupInvitationSentNotificationInfo } from 'src/features/notifications/group-invitation-sent';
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

const canCancelInvitation = computed(() => {
  const selfGroupRole = realtimeCtx.hget(
    'group-member',
    `${notificationContent.value.groupId}:${authStore().userId}`,
    'role',
  );

  const inviteeGroupRole = realtimeCtx.hget(
    'group-join-invitation',
    `${notificationContent.value.groupId}:${notificationContent.value.patientId}`,
    'role',
  );

  return (
    notificationContent.value.patientId != null &&
    canManageRole(selfGroupRole, inviteeGroupRole)
  );
});

const canAcceptInvitation = computed(() =>
  realtimeCtx.hget(
    'group-join-invitation',
    `${notificationContent.value.groupId}:${authStore().userId}`,
    'exists',
  ),
);

const notificationContent = computed(() =>
  openNotification(props.notification, (sealed) =>
    userSession.keyPair.decrypt(sealed),
  ),
);

const notificationInfo = createSmartComputed({
  get: () =>
    getGroupInvitationSentNotificationInfo(notificationContent.value, pages),
});

async function onClick() {
  await router().push(`/groups/${notificationContent.value.groupId}`);

  if (notificationContent.value.recipientType !== 'target') {
    openDialog(GroupSettingsDialog, {
      groupId: notificationContent.value.groupId,
      initialTab: 'Join invitations',
    });
  }

  closeNotifications();
}

async function _cancelJoinInvitation() {
  const { patientId } = notificationContent.value;

  if (patientId == null) {
    return;
  }

  try {
    await confirmDialog({
      title: 'Cancel join invitation',
      message: 'Are you sure you want to cancel the join invitation?',
      confirm: 'Cancel invitation',
    });

    await cancelJoinInvitation({
      groupId: notificationContent.value.groupId,
      patientId,
    });

    closeNotifications();
  } catch (error) {
    handleError(error);
  }
}

async function _rejectJoinInvitation() {
  try {
    await confirmDialog({
      title: 'Reject join invitation',
      message: 'Are you sure you want to reject the join invitation?',
      confirm: 'Reject',
    });

    await rejectJoinInvitation({
      groupId: notificationContent.value.groupId,
    });

    closeNotifications();
  } catch (error) {
    handleError(error);
  }
}

async function _acceptJoinInvitation() {
  openDialog(AcceptInvitationDialog, {
    groupIds: [notificationContent.value.groupId],
  })
    .onOk(async () => {
      const mainPageId = await appRuntime.realtime.hget(
        'group',
        notificationContent.value.groupId,
        'main-page-id',
      );

      await pages.goToPage(mainPageId, { fromParent: true });
    })
    .onDismiss(() => {
      closeNotifications();
    });
}
</script>
