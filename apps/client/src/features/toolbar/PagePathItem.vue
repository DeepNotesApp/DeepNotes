<template>
  <a
    class="path-item"
    :class="{ active }"
    :href="`https://deepnotes.app/pages/${pageId}`"
    :title="`${groupNameInfo.text} / ${pageTitleInfo.text}`"
    @click.prevent.stop="
      (event) => {
        pages.goToPage(pageId, {
          openInNewTab: isCtrlDown(event as MouseEvent),
        });

        if (
          pageId === pages.path.first &&
          tutorial.isNewUser &&
          tutorial.step === 5
        ) {
          tutorial.step++;
        }
      }
    "
  >
    <span
      class="group-name"
      :class="{ encrypted: groupNameInfo.status === 'encrypted' }"
    >
      {{ groupNameInfo.text }}
    </span>

    <span
      class="page-title"
      :class="{
        encrypted: pageTitleInfo.status === 'encrypted',
        empty: isEmpty,
      }"
    >
      {{ pageTitleInfo.text }}
    </span>

    <TutorialTooltip
      v-if="
        pageId === pages.path.first && tutorial.isNewUser && tutorial.step === 5
      "
      pos="bottom"
    >
      Click here to go back<br />to the main page.
    </TutorialTooltip>
  </a>
</template>

<script setup lang="ts">
import { watchUntilTrue } from '@stdlib/vue';
import { appRuntime } from 'src/core/app-runtime-state';
import { groupNames } from 'src/core/computed/graph';
import { pageGroupIds } from 'src/core/computed/graph';
import { useRealtimeContext } from 'src/core/realtime/context';
import { tutorialStore } from 'src/core/stores';
import { getPageTitle } from 'src/features/pages/page-title';
import { usePages } from 'src/features/pages/use-pages';
import TutorialTooltip from 'src/shared/components/TutorialTooltip.vue';
import { isCtrlDown } from 'src/shared/utils/misc';
import { computed, onMounted, ref } from 'vue';

const pages = usePages();
const tutorial = tutorialStore();

const props = defineProps<{
  pageId: string;
  active: boolean;
}>();

const realtimeCtx = useRealtimeContext();

const pageGroupId = computed(() => pageGroupIds()(props.pageId).get());
const groupNameInfo = computed(() => groupNames()(pageGroupId.value).get());
const pageTitleInfo = computed(() =>
  getPageTitle(props.pageId, { prefer: 'relative' }),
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

<style scoped>
.path-item {
  display: flex;
  flex-direction: column;
  max-width: 180px;
  padding: 2px 6px;
  overflow: hidden;
  line-height: 1.25;
  border-radius: var(--radius);
  color: var(--muted-foreground);
  text-overflow: ellipsis;
  cursor: pointer;
}
.path-item:hover {
  background: var(--hover);
  color: var(--foreground);
}
.path-item.active {
  color: var(--foreground);
  font-weight: 500;
}

/* Both lines get an ellipsis on their own: the group name above stays small */
.group-name,
.page-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.group-name {
  font-size: 11px;
  font-weight: 400;
  opacity: 0.8;
}
.group-name.encrypted,
.page-title.encrypted {
  color: var(--link);
}
.page-title.empty {
  color: var(--destructive);
}
</style>
