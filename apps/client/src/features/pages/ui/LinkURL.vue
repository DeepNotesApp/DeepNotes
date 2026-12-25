<template>
  <Combobox
    ref="field"
    label="Link URL"
    :disable="pages.page?.readOnly"
    :options="linkOptions"
    :model-value="modelValue"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <template #item="{ option }">
      <PageItemContent
        :icon="false"
        :page-id="option.pageId"
        prefer="absolute"
      />
    </template>
  </Combobox>
</template>

<script setup lang="ts">
import { useRealtimeContext } from 'src/core/realtime/context';
import { usePages } from 'src/features/pages/use-pages';
import Combobox from 'src/shared/components/Combobox.vue';
import { computed, ref } from 'vue';

import PageItemContent from './PageItemContent.vue';

const pages = usePages();

defineProps<{ modelValue: string | null | undefined }>();

defineEmits<{ 'update:modelValue': [value: string] }>();

const field = ref<{ focus: () => void }>();

defineExpose({ focus: () => field.value?.focus() });

const realtimeCtx = useRealtimeContext();

const linkOptions = computed(() =>
  pages.recents.ids
    .map((pageId) => {
      const groupId = realtimeCtx.hget('page', pageId, 'group-id');

      if (groupId == null) {
        return;
      }

      if (
        realtimeCtx.hget('group', groupId, 'permanent-deletion-date') != null ||
        realtimeCtx.hget('page', pageId, 'permanent-deletion-date') != null
      ) {
        return;
      }

      return {
        pageId,
        value: `/pages/${pageId}`,
      };
    })
    .filter((page) => page != null),
);
</script>
