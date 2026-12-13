<template>
  <div
    style="
      position: absolute;

      bottom: 60px;
      right: 16px;

      text-align: right;

      pointer-events: none;

      font-size: 12px;

      z-index: var(--z-toolbar);
    "
  >
    <div
      v-if="page.selection.elems.length > 0"
      class="selection-count"
    >
      {{ page.selection.elems.length }}
      item{{ pluralS(page.selection.elems.length) }} selected
    </div>

    <div
      v-if="page.status === 'success' && page.readOnly"
      style="margin-top: 3px"
    >
      Read-only page{{ subscriptionExpired ? ' (Subscription expired)' : '' }}
    </div>

    <SaveStatus
      v-if="page.status === 'success'"
      :key="page.id"
      :page="page"
    />
  </div>
</template>

<script setup lang="ts">
import { rolesMap } from '@deeplib/misc';
import { pluralS } from '@stdlib/misc';
import { useRealtimeContext } from 'src/core/realtime/context';
import { authStore } from 'src/core/stores';
import type { Page } from 'src/features/canvas/page';
import { computed } from 'vue';

import SaveStatus from './SaveStatus.vue';

const props = defineProps<{ page: Page }>();

const realtimeCtx = useRealtimeContext();

const subscriptionExpired = computed(
  () =>
    props.page.readOnly &&
    realtimeCtx.hget('user', authStore().userId, 'plan') !== 'pro' &&
    rolesMap()[
      realtimeCtx.hget(
        'group-member',
        `${props.page.groupId}:${authStore().userId}`,
        'role',
      )
    ]?.permissions.editGroupPages,
);
</script>

<style scoped lang="scss">
.selection-count {
  color: var(--link);
}
</style>
