<template>
  <ListItem
    clickable
    :active="currentTab === name"
    active-class="text-foreground"
    @click="$emit('set-tab', name)"
  >
    <ListItemSection avatar>
      <AppIcon :name="icon" />
    </ListItemSection>
    <ListItemSection>{{ name }}</ListItemSection>
  </ListItem>
</template>

<script setup lang="ts">
import AppIcon from 'src/shared/components/AppIcon.vue';
import ListItem from 'src/shared/components/list/ListItem.vue';
import ListItemSection from 'src/shared/components/list/ListItemSection.vue';
defineProps<{
  name: string;
  icon: string;
  currentTab: string;
}>();
</script>
