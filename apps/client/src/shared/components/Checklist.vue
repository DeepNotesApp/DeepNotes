<template>
  <div>
    <slot
      v-if="itemIds.length === 0"
      name="empty"
    ></slot>

    <ListItem
      v-for="(itemId, itemIndex) of itemIds"
      :key="itemId"
      clickable
      :active="selectedItemIds.has(itemId)"
      :aria-pressed="selectedItemIds.has(itemId)"
      v-bind="itemProps?.(itemId, itemIndex)"
      @click="(event: MouseEvent) => selectItem(itemId, event)"
    >
      <ListItemSection
        avatar
        class="pr-1"
      >
        <!-- Only shows it: the row is what is pressed -->
        <Checkbox
          :model-value="selectedItemIds.has(itemId)"
          class="pointer-events-none"
          inert
        />
      </ListItemSection>

      <slot
        name="item"
        :item-id="itemId"
        :item-index="itemIndex"
      ></slot>
    </ListItem>

    <!-- After the items: what loads more of them -->
    <slot name="end"></slot>
  </div>
</template>

<script setup lang="ts">
import Checkbox from 'src/shared/components/Checkbox.vue';
import ListItem from 'src/shared/components/list/ListItem.vue';
import ListItemSection from 'src/shared/components/list/ListItemSection.vue';

const emit = defineEmits<{
  select: [itemId: string];
  unselect: [itemId: string];
}>();

const props = defineProps<{
  itemIds: string[];
  selectedItemIds: Set<string>;

  /** More attributes for the row of an item */
  itemProps?: (itemId: string, itemIndex: number) => Record<string, unknown>;
}>();

let lastSelectedItemId: string;

// A click, or the key press that acts as one
function selectItem(itemId: string, event: Event) {
  if ('shiftKey' in event && event.shiftKey) {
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
