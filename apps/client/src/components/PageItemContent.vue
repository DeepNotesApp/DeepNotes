<template>
  <q-item-section
    v-if="icon"
    avatar
  >
    <q-icon
      name="mdi-note-text"
      class="page-icon"
      :class="{ empty: isEmpty }"
    />
  </q-item-section>

  <q-item-section>
    <q-item-label
      class="page-line"
      lines="1"
    >
      <span
        class="page-title"
        :class="{
          encrypted: pageTitleInfo.status === 'encrypted',
          empty: isEmpty,
        }"
      >
        {{ pageTitleInfo.text }}
      </span>

      <span class="group-name">{{ groupNameInfo.text }}</span>
    </q-item-label>
  </q-item-section>
</template>

<script setup lang="ts">
import { watchUntilTrue } from '@stdlib/vue';
import { useRealtimeContext } from 'src/code/areas/realtime/context';
import { groupNames } from 'src/code/pages/computed/group-names';
import { pageGroupIds } from 'src/code/pages/computed/page-group-id';
import { getPageTitle } from 'src/code/pages/utils';

const props = defineProps<{
  icon: boolean;
  pageId: string;
  prefer: 'relative' | 'absolute';
}>();

const realtimeCtx = useRealtimeContext();

const pageGroupId = computed(() => pageGroupIds()(props.pageId).get());
const groupNameInfo = computed(() => groupNames()(pageGroupId.value!).get());
const pageTitleInfo = computed(() =>
  getPageTitle(props.pageId, { prefer: props.prefer }),
);

const loading = ref(true);

onMounted(() => {
  void watchUntilTrue(() => {
    if (!internals.realtime.loading) {
      loading.value = false;
    }

    return !internals.realtime.loading;
  });
});

const isEmpty = computed(
  () =>
    !loading.value &&
    (!!realtimeCtx.hget('page', props.pageId, 'permanent-deletion-date') ||
      !!realtimeCtx.hget(
        'group',
        pageGroupId.value!,
        'permanent-deletion-date',
      ) ||
      (pageTitleInfo.value.status !== 'success' &&
        groupNameInfo.value.status !== 'success')),
);
</script>

<style scoped lang="scss">
// Title first, the group it belongs to as a quiet suffix: titles repeat
// across groups, but a second line per row made the lists twice as tall
.page-line {
  container-type: inline-size;
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.page-title {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.page-title.encrypted {
  color: var(--link);
}
.page-title.empty,
.page-icon.empty {
  color: var(--destructive);
}

.group-name {
  flex: 0 1 auto;
  max-width: 45%;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--muted-foreground);
  font-size: 12px;
}

/* Not enough room for both: the title wins */
@container (max-width: 200px) {
  .group-name {
    display: none;
  }
}
</style>
