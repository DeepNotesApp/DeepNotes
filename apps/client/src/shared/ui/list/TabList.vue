<template>
  <div
    class="flex flex-none gap-1 overflow-x-auto md:w-50 md:flex-col md:gap-0.5"
  >
    <ListItem
      v-for="tab in tabs"
      :key="tab.name"
      clickable
      :active="tab.name === modelValue"
      active-class="text-foreground"
      class="flex-none whitespace-nowrap"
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
import ListItem from 'src/shared/ui/list/ListItem.vue';
import ListItemSection from 'src/shared/ui/list/ListItemSection.vue';

export interface Tab {
  name: string;
  icon: string;
}

// The parts of a large dialog: a column beside them, or a row above on a phone
defineProps<{
  modelValue: string;
  tabs: readonly Tab[];
}>();

defineEmits<{ 'update:modelValue': [name: string] }>();
</script>
