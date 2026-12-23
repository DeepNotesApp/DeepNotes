<template>
  <div
    class="pointer-events-none absolute right-4 bottom-15 text-right"
    style="font-size: 12px; z-index: var(--z-toolbar)"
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
      Read-only page<template v-if="needsPro"
        >: editing needs Pro.
        <a
          :href="multiModePath('/pricing')"
          target="_blank"
          class="pointer-events-auto underline underline-offset-2"
          >See plans</a
        ></template
      >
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
import { multiModePath } from 'src/shared/utils/misc';
import { computed } from 'vue';

import SaveStatus from './SaveStatus.vue';

const props = defineProps<{ page: Page }>();

const realtimeCtx = useRealtimeContext();

// Their role lets them edit, their plan does not
const needsPro = computed(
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
