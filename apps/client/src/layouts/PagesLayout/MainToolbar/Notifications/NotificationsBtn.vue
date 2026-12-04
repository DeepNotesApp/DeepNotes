<template>
  <ToolbarBtn
    tooltip="Notifications"
    icon="mdi-bell"
    :disable="!uiStore().loggedIn"
  >
    <NotificationsPopup />

    <NotificationsBadge />
  </ToolbarBtn>
</template>

<script setup lang="ts">
import NotificationsBadge from './NotificationsBadge.vue';
import NotificationsPopup from './NotificationsPopup.vue';
</script>
