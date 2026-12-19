<template>
  <ListItem
    class="font-medium"
    clickable
    style="font-size: 15px"
    @click="scrollToAnchor('data-collection')"
  >
    <ListItemSection> Data collection </ListItemSection>
  </ListItem>

  <ListItem
    class="font-medium"
    clickable
    style="font-size: 15px"
    @click="scrollToAnchor('data-protection')"
  >
    <ListItemSection> Data protection </ListItemSection>
  </ListItem>

  <ListItem
    class="font-medium"
    clickable
    style="font-size: 15px"
    @click="scrollToAnchor('data-storage')"
  >
    <ListItemSection> Data storage </ListItemSection>
  </ListItem>

  <ListItem
    class="font-medium"
    clickable
    style="font-size: 15px"
    @click="scrollToAnchor('data-processing')"
  >
    <ListItemSection> Data processing </ListItemSection>
  </ListItem>

  <ListItem
    class="font-medium"
    clickable
    style="font-size: 15px"
    @click="scrollToAnchor('cookies')"
  >
    <ListItemSection> Cookies </ListItemSection>
  </ListItem>

  <ListItem
    class="font-medium"
    clickable
    style="font-size: 15px"
    @click="scrollToAnchor('user-rights')"
  >
    <ListItemSection> User rights </ListItemSection>
  </ListItem>

  <ListItem
    class="font-medium"
    clickable
    style="font-size: 15px"
    @click="scrollToAnchor('contact')"
  >
    <ListItemSection> Contact </ListItemSection>
  </ListItem>
</template>

<script setup lang="ts">
import ListItem from 'src/shared/components/list/ListItem.vue';
import ListItemSection from 'src/shared/components/list/ListItemSection.vue';
import { scrollToAnchor } from 'src/shared/utils/scroll-to-anchor';
</script>

<style scoped lang="scss">
[data-slot='list-item'] {
  height: 40px;
}
</style>
