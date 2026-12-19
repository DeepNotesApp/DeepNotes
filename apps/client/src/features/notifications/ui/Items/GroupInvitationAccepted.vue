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
import type { QMenu } from 'quasar';
import { openNotification } from 'src/core/notification-content';
import { userSession } from 'src/core/user-session';
import GroupSettingsDialog from 'src/features/groups/settings/GroupSettingsDialog.vue';
import { getGroupInvitationAcceptedNotificationInfo } from 'src/features/notifications/group-invitation-accepted';
import ListItemLabel from 'src/shared/components/list/ListItemLabel.vue';
import { $quasar, router } from 'src/shared/utils/helpers';
import type { Ref } from 'vue';
import { computed, inject } from 'vue';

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

const notificationsMenu = inject('notificationsMenu') as Ref<QMenu>;

async function onClick() {
  await router().push(`/groups/${notificationContent.value.groupId}`);

  $quasar().dialog({
    component: GroupSettingsDialog,

    componentProps: {
      groupId: notificationContent.value.groupId,
      initialTab: 'Members',
    },
  });

  notificationsMenu.value.hide();
}
</script>
