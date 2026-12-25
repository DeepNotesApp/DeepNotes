<template>
  <PanelSection v-if="known.length > 0">
    <dl
      class="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-muted-foreground"
    >
      <template
        v-for="date in known"
        :key="date.label"
      >
        <dt :title="date.title">{{ date.label }}</dt>
        <dd class="m-0 text-right">{{ format(date.value) }}</dd>
      </template>
    </dl>
  </PanelSection>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import PanelSection from './PanelSection.vue';

// When something was made and changed
const props = defineProps<{
  dates: {
    label: string;
    title?: string;
    value: number | null | undefined;
  }[];
}>();

const known = computed(() =>
  props.dates.flatMap(({ value, ...date }) =>
    value == null ? [] : [{ ...date, value }],
  ),
);

const { format } = new Intl.DateTimeFormat('en', {
  dateStyle: 'medium',
  timeStyle: 'short',
});
</script>
