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

    <LoadingOverlay
      v-if="page.loading || page.status == null"
      hint-when-slow
    />
  </div>
</template>

<script setup lang="ts">
import type { SymmetricKeyring } from '@stdlib/crypto';
import { DataLayer } from '@stdlib/crypto';
import { groupContentKeyrings } from 'src/core/computed/graph';
import { pageKeyrings } from 'src/core/computed/graph';
import { useRealtimeContext } from 'src/core/realtime/context';
import { authStore } from 'src/core/stores';
import type { Page } from 'src/features/canvas/page';
import LoadingOverlay from 'src/shared/components/LoadingOverlay.vue';
import { mainLogger } from 'src/shared/utils/logger';
import { provide, shallowRef, watch, watchEffect } from 'vue';

import DOMDisplay from '../canvas/world/DOMDisplay.vue';
import type { KeyringState, PageGate, PageGateFacts } from './page-gate';
import { pageGate } from './page-gate';
import DisplayScreens from './screens/DisplayScreens.vue';

const props = defineProps<{
  page: Page;
}>();

provide('page', props.page);

const componentLogger = mainLogger.sub('DisplayPage').sub(props.page.id);

const realtimeCtx = useRealtimeContext();

/** Reading a value subscribes to it: all are asked for on every run. */
function readFacts(): PageGateFacts {
  const pageId = props.page.id;
  const userId = authStore().userId || null;

  const groupId = realtimeCtx.hget('page', pageId, 'group-id');

  const facts: PageGateFacts = {
    loading: false,
    groupId,
    now: new Date(),
    pageDeletionDate: realtimeCtx.hget(
      'page',
      pageId,
      'permanent-deletion-date',
    ),
  };

  realtimeCtx.hget('page', pageId, 'encrypted-symmetric-keyring');

  if (groupId != null) {
    facts.groupDeletionDate = realtimeCtx.hget(
      'group',
      groupId,
      'permanent-deletion-date',
    );
    facts.groupIsPublic = realtimeCtx.hget('group', groupId, 'is-public');

    if (userId != null) {
      const member = `${groupId}:${userId}`;

      facts.joinRequestRejected = realtimeCtx.hget(
        'group-join-request',
        member,
        'rejected',
      );
      facts.invited = !!realtimeCtx.hget(
        'group-join-invitation',
        member,
        'exists',
      );
      facts.memberRole = realtimeCtx.hget('group-member', member, 'role');
    }

    facts.groupContentKeyring = keyringState(
      groupContentKeyrings()(groupId).get(),
    );
    facts.pageKeyring = keyringState(
      pageKeyrings()(`${groupId}:${pageId}`).get(),
    );
  }

  facts.loading = realtimeCtx.loading;

  return facts;
}

function keyringState(keyring?: SymmetricKeyring): KeyringState | undefined {
  return keyring == null
    ? undefined
    : keyring.topLayer === DataLayer.Raw
    ? 'unlocked'
    : 'locked';
}

const gate = shallowRef<PageGate>({ kind: 'wait' });

watchEffect(() => {
  gate.value = pageGate(readFacts());
});

// Acted on only when the answer changes, so that a rotated key or a new role
// leaves an open page alone
watch(
  () => (gate.value.kind === 'blocked' ? gate.value.status : gate.value.kind),
  () => {
    const { page } = props;
    const current = gate.value;

    componentLogger.info(`Gate: ${current.kind}`);

    if (current.kind === 'open') {
      void page.open();

      return;
    }

    if (current.kind === 'blocked') {
      page.close(current.status);

      return;
    }

    // An open page stays as it is while something is being read again
    if (page.peekStatus() === 'success') {
      return;
    }

    if (current.kind === 'unreadable') {
      page.fail('This page could not be decrypted with your keys.');
    } else {
      page.setStatus(undefined, true);
    }
  },
  { immediate: true },
);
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
