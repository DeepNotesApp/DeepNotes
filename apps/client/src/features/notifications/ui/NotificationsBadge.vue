<template>
  <span
    v-if="numUnreadNotifications > 0"
    class="absolute -top-0.5 -right-0.5 min-w-4 rounded-full bg-destructive px-1 text-center text-[0.625rem]/4 font-semibold text-destructive-foreground"
  >
    0" color="red" floating rounded >
    {{ numUnreadNotifications }}
  </span>
</template>

<script setup lang="ts">
import { pagesStore } from 'src/core/stores';
import { computed } from 'vue';
const numUnreadNotifications = computed(() => {
  return (
    pagesStore().notifications.items.reduce((acc, notification) => {
      if (
        notification.id > (pagesStore().notifications.lastNotificationRead ?? 0)
      ) {
        return acc + 1;
      } else {
        return acc;
      }
    }, 0) ?? 0
  );
});
</script>
