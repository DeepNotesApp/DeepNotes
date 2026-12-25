<template>
  <NotificationsPopup>
    <template #trigger>
      <IconButton
        tooltip="Notifications"
        icon="mdi-bell"
        :disabled="!uiStore().loggedIn"
      >
        <NotificationsBadge />
      </IconButton>
    </template>
  </NotificationsPopup>
</template>

<script setup lang="ts">
import { uiStore } from 'src/core/stores';
import IconButton from 'src/shared/ui/button/IconButton.vue';

import NotificationsBadge from './NotificationsBadge.vue';
import NotificationsPopup from './NotificationsPopup.vue';
</script>
