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
import { getGroupInvitationRejectedNotificationInfo } from 'src/features/notifications/group-invitation-rejected';
import ListItemLabel from 'src/shared/components/list/ListItemLabel.vue';
import { router } from 'src/shared/utils/helpers';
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
    getGroupInvitationRejectedNotificationInfo(notificationContent.value),
});

const notificationsMenu = inject('notificationsMenu') as Ref<QMenu>;

async function onClick() {
  await router().push(`/groups/${notificationContent.value.groupId}`);

  notificationsMenu.value.hide();
}
</script>
