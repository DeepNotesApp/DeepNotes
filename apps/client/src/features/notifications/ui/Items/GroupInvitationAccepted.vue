<template>
  <NotificationItem
    :notification="notification"
    @click="onClick"
  >
    <ListItemLabel>{{ notificationInfo.get()?.message }}</ListItemLabel>
  </NotificationItem>
</template>

<script setup lang="ts">
import type { DeepNotesNotification } from '@deeplib/misc';
import { createSmartComputed } from '@stdlib/vue';
import { openNotification } from 'src/core/notification-content';
import { userSession } from 'src/core/user-session';
import GroupSettingsDialog from 'src/features/groups/settings/GroupSettingsDialog.vue';
import { getGroupInvitationAcceptedNotificationInfo } from 'src/features/notifications/group-invitation-accepted';
import ListItemLabel from 'src/shared/components/list/ListItemLabel.vue';
import { openDialog } from 'src/shared/ui/dialog';
import { router } from 'src/shared/utils/helpers';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { computed } from 'vue';

import NotificationItem from '../NotificationItem.vue';

const props = defineProps<{
  notification: DeepNotesNotification;
}>();

const notificationContent = computed(() =>
  openNotification(props.notification, (sealed) =>
    userSession.keyPair.decrypt(sealed),
  ),
);

const notificationInfo = createSmartComputed({
  get: () =>
    getGroupInvitationAcceptedNotificationInfo(notificationContent.value),
});

const closeNotifications = injectStrict<() => void>('closeNotifications');

async function onClick() {
  await router().push(`/groups/${notificationContent.value.groupId}`);

  openDialog(GroupSettingsDialog, {
    groupId: notificationContent.value.groupId,
    initialTab: 'Members',
  });

  closeNotifications();
}
</script>
