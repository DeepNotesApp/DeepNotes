<template>
  <ListItemSection
    v-if="icon"
    avatar
  >
    <AppIcon
      name="mdi-note-text"
      class="page-icon"
      :class="{ empty: isEmpty }"
    />
  </ListItemSection>

  <ListItemSection class="page-item-text">
    <ListItemLabel
      v-if="groupFirst"
      caption
      class="mt-0!"
      lines="1"
    >
      {{ groupNameInfo.text }}
    </ListItemLabel>

    <ListItemLabel
      class="page-title"
      :class="{
        encrypted: pageTitleInfo.status === 'encrypted',
        empty: isEmpty,
      }"
      lines="1"
    >
      {{ pageTitleInfo.text }}
    </ListItemLabel>

    <ListItemLabel
      v-if="!groupFirst"
      caption
      class="mt-0!"
      lines="1"
    >
      {{ groupNameInfo.text }}
    </ListItemLabel>
  </ListItemSection>
</template>

<script setup lang="ts">
import { watchUntilTrue } from '@stdlib/vue';
import { appRuntime } from 'src/core/app-runtime-state';
import { groupNames } from 'src/core/computed/graph';
import { pageGroupIds } from 'src/core/computed/graph';
import { useRealtimeContext } from 'src/core/realtime/context';
import { getPageTitle } from 'src/features/pages/page-title';
import AppIcon from 'src/shared/components/AppIcon.vue';
import ListItemLabel from 'src/shared/components/list/ListItemLabel.vue';
import ListItemSection from 'src/shared/components/list/ListItemSection.vue';
import { computed, onMounted, ref } from 'vue';

const props = defineProps<{
  icon: boolean;
  pageId: string;
  prefer: 'relative' | 'absolute';
  // Put the group name above the page title instead of below
  groupFirst?: boolean;
}>();

const realtimeCtx = useRealtimeContext();

const pageGroupId = computed(() => pageGroupIds()(props.pageId).get());
const groupNameInfo = computed(() => groupNames()(pageGroupId.value).get());
const pageTitleInfo = computed(() =>
  getPageTitle(props.pageId, { prefer: props.prefer }),
);

const loading = ref(true);

onMounted(() => {
  void watchUntilTrue(() => {
    if (!appRuntime.realtime.loading) {
      loading.value = false;
    }

    return !appRuntime.realtime.loading;
  });
});

const isEmpty = computed(
  () =>
    !loading.value &&
    (!!realtimeCtx.hget('page', props.pageId, 'permanent-deletion-date') ||
      (pageGroupId.value != null &&
        !!realtimeCtx.hget(
          'group',
          pageGroupId.value,
          'permanent-deletion-date',
        )) ||
      (pageTitleInfo.value.status !== 'success' &&
        groupNameInfo.value.status !== 'success')),
);
</script>

<style scoped lang="scss">
// Two lines: the title, and the group it belongs to underneath. Titles repeat
// across groups, and both lines get the full width instead of cutting each other
.page-title {
  line-height: 1.3;
}
.page-title.encrypted {
  color: var(--link);
}
.page-title.empty,
.page-icon.empty {
  color: var(--destructive);
}
</style>
