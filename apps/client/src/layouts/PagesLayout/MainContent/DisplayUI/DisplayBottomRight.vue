<template>
  <div
    style="
      position: absolute;

      bottom: 60px;
      right: 16px;

      text-align: right;

      pointer-events: none;

      font-size: 12px;
    "
  >
    <div
      v-if="page.selection.react.elems.length > 0"
      class="selection-count"
    >
      {{ page.selection.react.elems.length }}
      item{{ pluralS(page.selection.react.elems.length) }} selected
    </div>

    <div
      v-if="page.react.status === 'success' && page.react.readOnly"
      style="margin-top: 3px"
    >
      Read-only page{{ subscriptionExpired ? ' (Subscription expired)' : '' }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { rolesMap } from '@deeplib/misc';
import { pluralS } from '@stdlib/misc';
import { useRealtimeContext } from 'src/code/areas/realtime/context';
import { usePages } from 'src/code/pages/use-pages';
import { authStore } from 'src/code/stores';
import { computed } from 'vue';

const pages = usePages();

const page = computed(() => pages.react.page);

const realtimeCtx = useRealtimeContext();

const subscriptionExpired = computed(
  () =>
    page.value.react.readOnly &&
    realtimeCtx.hget('user', authStore().userId, 'plan') !== 'pro' &&
    rolesMap()[
      realtimeCtx.hget(
        'group-member',
        `${page.value.react.groupId}:${authStore().userId}`,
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
