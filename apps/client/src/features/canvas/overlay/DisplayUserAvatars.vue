<template>
  <div
    style="
      position: absolute;
      top: 0;
      right: 0;
      bottom: 0;
      left: 0;
      pointer-events: none;
    "
  >
    <div
      v-for="(userState, index) in page.collab.presence.react.userStates"
      :key="userState[0]"
      class="display-user-avatar"
      :class="{ self: userState[0] === authStore().userId }"
      :style="{
        left: `${($q.platform.is.mobile ? 82 : 16) + 40 * index}px`,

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
import { useQuasar } from 'quasar';
import { authStore } from 'src/core/stores';
import { usePages } from 'src/features/pages/use-pages';
import { getNameInitials } from 'src/shared/utils/misc';
import { computed } from 'vue';

const pages = usePages();

const $q = useQuasar();

const page = computed(() => pages.react.page);
</script>

<style scoped>
.display-user-avatar {
  position: absolute;
  bottom: 16px;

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
