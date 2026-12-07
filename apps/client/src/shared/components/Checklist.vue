<template>
  <q-list>
    <PassthroughComponent
      :is="itemsWrapper"
      v-bind="wrapperProps"
      v-on="wrapperEvents ?? {}"
    >
      <slot
        v-if="itemIds.length === 0"
        name="empty"
      ></slot>

      <q-item
        v-for="(itemId, itemIndex) of itemIds"
        :key="itemId"
        clickable
        v-ripple
        :style="{
          'background-color': selectedItemIds.has(itemId) ? 'var(--input)' : '',
        }"
        @click="(event) => selectItem(itemId, event)"
        v-bind="props.itemProps?.(itemId, itemIndex)"
      >
        <q-item-section
          avatar
          style="padding-right: 4px"
        >
          <Checkbox
            :model-value="selectedItemIds.has(itemId)"
            style="pointer-events: none; max-height: 100%"
          />
        </q-item-section>

        <slot
          name="item"
          :item-id="itemId"
          :item-index="itemIndex"
        ></slot>
      </q-item>
    </PassthroughComponent>
  </q-list>
</template>

<script setup lang="ts">
import type { QItemProps, QListProps } from 'quasar';
import Checkbox from 'src/shared/components/Checkbox.vue';
import PassthroughComponent from 'src/shared/components/PassthroughComponent.vue';
import { touchModifiers } from 'src/shared/utils/touch-modifiers';
import type { Component } from 'vue';

const emit = defineEmits<{
  select: [itemId: string];
  unselect: [itemId: string];
}>();

interface Props extends /* @vue-ignore */ QListProps {
  itemIds: string[];
  selectedItemIds: Set<string>;

  itemProps?: (
    itemId: string,
    itemIndex: number,
  ) => QItemProps & Record<string, unknown>;

  itemsWrapper?: string | Component | object;
  wrapperProps?: Record<string, unknown>;
  wrapperEvents?: Record<string, unknown>;
}

const props = defineProps<Props>();

let lastSelectedItemId: string;

// A click, or the key press that acts as one
function selectItem(itemId: string, event: Event) {
  if (('shiftKey' in event && event.shiftKey) || touchModifiers.alt) {
    const sourceItemIndex = props.itemIds.indexOf(lastSelectedItemId);
    const targetItemIndex = props.itemIds.indexOf(itemId);

    if (
      sourceItemIndex >= 0 &&
      targetItemIndex >= 0 &&
      sourceItemIndex !== targetItemIndex
    ) {
      const sign = Math.sign(targetItemIndex - sourceItemIndex);

      const add = !props.selectedItemIds.has(itemId);

      for (let i = sourceItemIndex; i !== targetItemIndex + sign; i += sign) {
        if (add) {
          props.selectedItemIds.add(props.itemIds[i]);
          emit('select', props.itemIds[i]);
        } else {
          props.selectedItemIds.delete(props.itemIds[i]);
          emit('unselect', props.itemIds[i]);
        }
      }
    }
  } else {
    if (props.selectedItemIds.has(itemId)) {
      props.selectedItemIds.delete(itemId);
      emit('unselect', itemId);
    } else {
      props.selectedItemIds.add(itemId);
      emit('select', itemId);
    }
  }

  lastSelectedItemId = itemId;
}
</script>
