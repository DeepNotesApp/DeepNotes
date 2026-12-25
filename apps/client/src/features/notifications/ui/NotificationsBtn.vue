<template>
  <NotificationsPopup>
    <template #trigger>
      <ToolbarBtn
        tooltip="Notifications"
        icon="mdi-bell"
        :disable="!uiStore().loggedIn"
      >
        <NotificationsBadge />
      </ToolbarBtn>
    </template>
  </NotificationsPopup>
</template>

<script setup lang="ts">
import { uiStore } from 'src/core/stores';
import ToolbarBtn from 'src/shared/components/ToolbarBtn.vue';

import NotificationsBadge from './NotificationsBadge.vue';
import NotificationsPopup from './NotificationsPopup.vue';
</script>
