<template>
  <ListItem
    class="font-medium"
    clickable
    style="font-size: 15px"
    @click="scrollToAnchor('legal-entity-status')"
  >
    <ListItemSection>Legal Entity Status</ListItemSection>
  </ListItem>

  <ListItem
    class="font-medium"
    clickable
    style="font-size: 15px"
    @click="scrollToAnchor('user-responsibility')"
  >
    <ListItemSection>User Responsibility</ListItemSection>
  </ListItem>

  <ListItem
    class="font-medium"
    clickable
    style="font-size: 15px"
    @click="scrollToAnchor('acceptable-use')"
  >
    <ListItemSection>Acceptable use</ListItemSection>
  </ListItem>

  <ListItem
    class="font-medium"
    clickable
    style="font-size: 15px"
    @click="scrollToAnchor('subscription-and-refunds')"
  >
    <ListItemSection>Subscription and refunds</ListItemSection>
  </ListItem>

  <ListItem
    class="font-medium"
    clickable
    style="font-size: 15px"
    @click="scrollToAnchor('account-suspension')"
  >
    <ListItemSection>Account suspension</ListItemSection>
  </ListItem>

  <ListItem
    class="font-medium"
    clickable
    style="font-size: 15px"
    @click="scrollToAnchor('limitation-of-liability')"
  >
    <ListItemSection>Limitation of liability</ListItemSection>
  </ListItem>

  <ListItem
    class="font-medium"
    clickable
    style="font-size: 15px"
    @click="scrollToAnchor('contact-information')"
  >
    <ListItemSection>Contact information</ListItemSection>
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
