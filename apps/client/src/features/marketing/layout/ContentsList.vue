<template>
  <template
    v-for="section in sections"
    :key="section.anchor"
  >
    <ListItem
      v-for="(item, index) in [section, ...(section.children ?? [])]"
      :key="item.anchor"
      clickable
      :class="
        index > 0
          ? 'pl-5'
          : section.children != null && 'mt-4 font-semibold first:mt-0'
      "
      @click="scrollToAnchor(item.anchor)"
    >
      <ListItemSection>{{ item.label }}</ListItemSection>
    </ListItem>
  </template>
</template>

<script setup lang="ts">
import ListItem from 'src/shared/ui/list/ListItem.vue';
import ListItemSection from 'src/shared/ui/list/ListItemSection.vue';
import { scrollToAnchor } from 'src/shared/utils/scroll-to-anchor';

type Item = { label: string; anchor: string };

// The contents of a long page: at its side, or in the header's menu on a narrow
// screen. An anchor is the id that the heading gets from its text.
defineProps<{ sections: (Item & { children?: Item[] })[] }>();
</script>
