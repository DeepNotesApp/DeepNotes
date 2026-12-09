<template>
  <div
    class="display-page"
    :class="{ 'readonly-page': page.readOnly }"
    :data-page-id="page.id"
  >
    <DisplayScreens />

    <DOMDisplay
      :region="page.root"
      class="display-overlay"
      style="text-align: center"
      :data-page-id="page.id"
    />

    <LoadingOverlay v-if="page.loading || page.status == null" />
  </div>
</template>

<script setup lang="ts">
import { DataLayer } from '@stdlib/crypto';
import { groupContentKeyrings } from 'src/core/computed/graph';
import { pageGroupIds } from 'src/core/computed/graph';
import { pageKeyrings } from 'src/core/computed/graph';
import { useRealtimeContext } from 'src/core/realtime/context';
import { authStore } from 'src/core/stores';
import type { Page } from 'src/features/canvas/page';
import LoadingOverlay from 'src/shared/components/LoadingOverlay.vue';
import { mainLogger } from 'src/shared/utils/logger';
import { provide, watchEffect } from 'vue';

import DOMDisplay from '../canvas/world/DOMDisplay.vue';
import DisplayScreens from './screens/DisplayScreens.vue';

const props = defineProps<{
  page: Page;
}>();

provide('page', props.page);

const componentLogger = mainLogger.sub('DisplayPage').sub(props.page.id);

const realtimeCtx = useRealtimeContext();

watchEffect(() => {
  // Subscribe to required values

  componentLogger.info('Subscribing to required values');

  const pageIsDeleted = !!realtimeCtx.hget(
    'page',
    props.page.id,
    'permanent-deletion-date',
  );

  const pageIsPermanentlyDeleted = !pageIsDeleted
    ? false
    : new Date() >
      realtimeCtx.hget('page', props.page.id, 'permanent-deletion-date');

  const groupId = pageGroupIds()(props.page.id).get();

  const groupIsDeleted =
    groupId == null
      ? false
      : !!realtimeCtx.hget('group', groupId, 'permanent-deletion-date');

  const groupIsPermanentlyDeleted =
    groupId == null || !groupIsDeleted
      ? false
      : new Date() >
        realtimeCtx.hget('group', groupId, 'permanent-deletion-date');

  const groupIsPublic =
    groupId == null ? false : realtimeCtx.hget('group', groupId, 'is-public');

  const groupJoinRequestRejected =
    groupId == null || authStore().userId == null
      ? false
      : realtimeCtx.hget(
          'group-join-request',
          `${groupId}:${authStore().userId}`,
          'rejected',
        );

  const groupJoinInvitationExists =
    groupId == null || authStore().userId == null
      ? false
      : !!realtimeCtx.hget(
          'group-join-invitation',
          `${groupId}:${authStore().userId}`,
          'exists',
        );

  const groupMemberRole =
    groupId == null || authStore().userId == null
      ? null
      : realtimeCtx.hget(
          'group-member',
          `${groupId}:${authStore().userId}`,
          'role',
        );

  const groupContentKeyring =
    groupId == null ? null : groupContentKeyrings()(groupId).get();

  const pageKeyring =
    groupId == null
      ? null
      : pageKeyrings()(`${groupId}:${props.page.id}`).get();

  // Don't reload an open page just because its key was rotated. A page that
  // isn't open yet has to continue: the key may be the last value to arrive.
  // The status is read raw so that this effect doesn't depend on it.

  realtimeCtx.hget('page', props.page.id, 'encrypted-symmetric-keyring');

  componentLogger.info('Changed values: %o', realtimeCtx.changed);

  if (
    props.page.peekStatus() === 'success' &&
    realtimeCtx.changed.size === 1 &&
    realtimeCtx.changed.has(`page:${props.page.id}>encrypted-symmetric-keyring`)
  ) {
    return;
  }

  props.page.setStatus(undefined, true);

  props.page.collab.websocket.disconnect();

  componentLogger.info('Checking if all required values arrived');

  if (realtimeCtx.loading) {
    componentLogger.info('Missing required values: %o', realtimeCtx.pending);
    return;
  }

  componentLogger.info("Checking if page doesn't exist");

  if (
    groupId == null ||
    pageIsPermanentlyDeleted ||
    groupIsPermanentlyDeleted
  ) {
    props.page.setStatus('page-nonexistent');
    return;
  }

  componentLogger.info('Checking if group is deleted');

  if (groupIsDeleted) {
    props.page.setStatus('group-deleted');
    return;
  }

  componentLogger.info('Checking if page is deleted');

  if (pageIsDeleted) {
    props.page.setStatus('page-deleted');
    return;
  }

  componentLogger.info('Checking if user was rejected from group');

  if (groupJoinRequestRejected) {
    props.page.setStatus('rejected');
    return;
  }

  componentLogger.info('Checking if user was invited to group');

  if (groupJoinInvitationExists) {
    props.page.setStatus('invited');
    return;
  }

  componentLogger.info('Checking if user is not authorized');

  if (!groupIsPublic && groupMemberRole == null) {
    props.page.setStatus('unauthorized');
    return;
  }

  componentLogger.info('Checking if group is password protected');

  if (groupContentKeyring?.topLayer === DataLayer.Symmetric) {
    props.page.setStatus('password');
    return;
  }

  componentLogger.info('Checking if can finish setup');

  if (pageKeyring?.topLayer === DataLayer.Raw) {
    void props.page.finishSetup();
    return;
  }

  componentLogger.info('Loading...');
});
</script>

<style lang="scss" scoped>
.display-page {
  position: absolute;

  top: 0;
  right: 0;
  bottom: 0;
  left: 0;

  /* A real stacking context that sits below the overlay (z-index: 0, not
     auto), so the notes' huge z-indexes stay inside it */
  z-index: 0;
  isolation: isolate;

  :deep() {
    a {
      text-decoration: none;

      color: unset;

      outline: none;
    }

    * {
      touch-action: none;
    }
  }
}
</style>
