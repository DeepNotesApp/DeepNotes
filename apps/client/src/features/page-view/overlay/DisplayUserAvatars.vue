<template>
  <div class="display-user-avatars">
    <div
      v-for="userState in page.collab.presence.react.userStates"
      :key="userState[0]"
      class="display-user-avatar"
      :class="{ self: userState[0] === authStore().userId }"
      :style="{
        // You are not told apart from yourself: only the others get a hue
        'background-color':
          userState[0] === authStore().userId
            ? undefined
            : userState[1].user.color,
      }"
    >
      {{ getNameInitials(userState[1].user.name ?? '') }}

      <q-tooltip
        anchor="top middle"
        self="bottom middle"
        transition-show="jump-up"
        transition-hide="jump-down"
      >
        {{ userState[1].user.name }}
      </q-tooltip>
    </div>
  </div>
</template>

<script setup lang="ts">
import { authStore } from 'src/core/stores';
import { usePages } from 'src/features/pages/use-pages';
import { getNameInitials } from 'src/shared/utils/misc';
import { computed } from 'vue';

const pages = usePages();

const page = computed(() => pages.page);
</script>

<style scoped>
/* Takes what the canvas controls leave free, and wraps upwards past that */
.display-user-avatars {
  flex: 1;
  display: flex;
  flex-wrap: wrap-reverse;
  gap: 8px;
  /* Centers the first row on the canvas controls */
  margin-bottom: 4px;
}

.display-user-avatar {
  flex: none;

  border-radius: 9999px;
  background-color: var(--foreground);
  color: var(--background);

  width: 32px;
  height: 32px;
  font-size: 12px;

  display: flex;
  justify-content: center;
  align-items: center;

  pointer-events: auto;

  font-weight: 600;
}
.display-user-avatar:not(.self) {
  color: #fff;
}
</style>
