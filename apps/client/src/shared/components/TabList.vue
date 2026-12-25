<template>
  <div
    :class="
      horizontal ? 'flex gap-1 overflow-x-auto p-1' : 'w-50 flex-none p-1'
    "
  >
    <ListItem
      v-for="tab in tabs"
      :key="tab.name"
      clickable
      :active="tab.name === modelValue"
      active-class="text-foreground"
      :class="horizontal && 'flex-none whitespace-nowrap'"
      :aria-current="tab.name === modelValue ? 'true' : undefined"
      @click="$emit('update:modelValue', tab.name)"
    >
      <ListItemSection avatar>
        <AppIcon :name="tab.icon" />
      </ListItemSection>
      <ListItemSection>{{ tab.name }}</ListItemSection>
    </ListItem>
  </div>
</template>

<script setup lang="ts">
import AppIcon from 'src/shared/components/AppIcon.vue';
import ListItem from 'src/shared/components/list/ListItem.vue';
import ListItemSection from 'src/shared/components/list/ListItemSection.vue';

export interface Tab {
  name: string;
  icon: string;
}

defineProps<{
  modelValue: string;
  tabs: readonly Tab[];
  /** In a row that scrolls, for a narrow screen */
  horizontal?: boolean;
}>();

defineEmits<{ 'update:modelValue': [name: string] }>();
</script>
