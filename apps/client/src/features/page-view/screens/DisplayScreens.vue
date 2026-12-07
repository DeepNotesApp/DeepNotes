<template>
  <div
    class="display-screens"
    :data-page-id="page.id"
  >
    <DisplayErrorScreen v-if="page.status === 'error'" />
    <DisplayNonExistentScreen v-else-if="page.status === 'page-nonexistent'" />
    <DisplayPageDeletedScreen
      v-else-if="page.status === 'page-deleted' && page.groupId != null"
      :group-id="page.groupId"
    />
    <DisplayGroupDeletedScreen
      v-else-if="page.status === 'group-deleted' && page.groupId != null"
      :group-id="page.groupId"
    />
    <DisplayInvitedScreen
      v-else-if="page.status === 'invited' && page.groupId != null"
      :group-id="page.groupId"
    />
    <DisplayRejectedScreen v-else-if="page.status === 'rejected'" />
    <DisplayUnauthorizedScreen
      v-else-if="page.status === 'unauthorized' && page.groupId != null"
      :group-id="page.groupId"
    />
    <DisplayPasswordScreen
      v-else-if="page.status === 'password' && page.groupId != null"
      :group-id="page.groupId"
    />
    <DisplayWorld v-else-if="page.status === 'success'" />
  </div>
</template>

<script setup lang="ts">
import type { Page } from 'src/features/canvas/page';
import { injectStrict } from 'src/shared/utils/inject-strict';

import DisplayWorld from '../../canvas/world/DisplayWorld.vue';
import DisplayErrorScreen from './DisplayErrorScreen.vue';
import DisplayGroupDeletedScreen from './DisplayGroupDeletedScreen.vue';
import DisplayInvitedScreen from './DisplayInvitedScreen.vue';
import DisplayNonExistentScreen from './DisplayNonExistentScreen.vue';
import DisplayPageDeletedScreen from './DisplayPageDeletedScreen.vue';
import DisplayPasswordScreen from './DisplayPasswordScreen.vue';
import DisplayRejectedScreen from './DisplayRejectedScreen.vue';
import DisplayUnauthorizedScreen from './DisplayUnauthorizedScreen.vue';

const page = injectStrict<Page>('page');
</script>

<style scoped>
.display-screens {
  position: absolute;

  top: 0;
  right: 0;
  bottom: 0;
  left: 0;

  overflow: hidden;

  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;

  text-align: center;

  padding: 32px;
}
</style>
