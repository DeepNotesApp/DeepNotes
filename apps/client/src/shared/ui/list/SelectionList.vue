<template>
  <div class="flex min-h-0 flex-1 flex-col gap-3">
    <div
      class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-l border-transparent pl-3"
    >
      <Checkbox
        :model-value="numSelected > 0 && numSelected === itemIds.length"
        :indeterminate="numSelected > 0 && numSelected < itemIds.length"
        :disabled="itemIds.length === 0"
        :label="numSelected === 0 ? 'Select all' : `${numSelected} selected`"
        @update:model-value="toggleAll"
      />

      <slot name="filter"></slot>
    </div>

    <Checklist
      class="min-h-0 overflow-y-auto rounded-lg border border-border p-1"
      :item-ids="itemIds"
      :selected-item-ids="selected"
      :item-props="itemProps"
      @select="(id) => selected.add(id)"
      @unselect="(id) => selected.delete(id)"
    >
      <template #empty>
        <div class="px-2 py-1.5 text-sm text-muted-foreground">{{ empty }}</div>
      </template>

      <template #item="{ itemId }">
        <slot
          name="item"
          :item-id="itemId"
        ></slot>
      </template>

      <template #end>
        <slot name="end"></slot>
      </template>
    </Checklist>

    <!-- What can be done with the selected ones -->
    <div class="flex flex-wrap gap-2">
      <slot name="actions"></slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import Checkbox from 'src/shared/ui/form/Checkbox.vue';
import { computed } from 'vue';

import Checklist from './Checklist.vue';

// Things to select, and what to do with them
const props = defineProps<{
  itemIds: string[];
  /** Changed in place. It may hold ids that are not in the list any more. */
  selected: Set<string>;
  /** What it says with nothing in it */
  empty?: string;
  itemProps?: (itemId: string, itemIndex: number) => Record<string, unknown>;
}>();

const numSelected = computed(
  () => props.itemIds.filter((id) => props.selected.has(id)).length,
);

function toggleAll(all: boolean) {
  for (const id of props.itemIds) {
    if (all) {
      props.selected.add(id);
    } else {
      props.selected.delete(id);
    }
  }
}
</script>
