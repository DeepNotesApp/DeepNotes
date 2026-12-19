<template>
  <ListItem
    class="font-bold"
    clickable
    style="font-size: 18px"
    @click="scrollToAnchor('overview')"
  >
    <ListItemSection>Overview</ListItemSection>
  </ListItem>

  <ListItem
    clickable
    @click="scrollToAnchor('encryption-practices')"
  >
    <ListItemSection class="pl-6"> Encryption practices </ListItemSection>
  </ListItem>

  <ListItem
    clickable
    @click="scrollToAnchor('encryption-key-hierarchy')"
  >
    <ListItemSection class="pl-6"> Encryption key hierarchy </ListItemSection>
  </ListItem>

  <ListItem
    clickable
    @click="scrollToAnchor('live-collaboration')"
  >
    <ListItemSection class="pl-6"> Realtime collaboration </ListItemSection>
  </ListItem>

  <ListItem
    clickable
    @click="scrollToAnchor('password-protected-groups')"
  >
    <ListItemSection class="pl-6"> Password protected groups </ListItemSection>
  </ListItem>

  <ListItem
    clickable
    @click="scrollToAnchor('public-groups')"
  >
    <ListItemSection class="pl-6"> Public groups </ListItemSection>
  </ListItem>

  <Gap class="h-4" />

  <ListItem
    class="font-bold"
    clickable
    style="font-size: 18px"
    @click="scrollToAnchor('operations')"
  >
    <ListItemSection>Operations</ListItemSection>
  </ListItem>

  <ListItem
    clickable
    @click="scrollToAnchor('registering-a-user')"
  >
    <ListItemSection class="pl-6"> Registering a user </ListItemSection>
  </ListItem>

  <ListItem
    clickable
    @click="scrollToAnchor('authenticating-a-user')"
  >
    <ListItemSection class="pl-6"> Authenticating a user </ListItemSection>
  </ListItem>

  <ListItem
    clickable
    @click="scrollToAnchor('refreshing-a-session')"
  >
    <ListItemSection class="pl-6"> Refreshing a session </ListItemSection>
  </ListItem>

  <ListItem
    clickable
    @click="scrollToAnchor('adding-a-group-member')"
  >
    <ListItemSection class="pl-6"> Adding a group member </ListItemSection>
  </ListItem>

  <ListItem
    clickable
    @click="scrollToAnchor('removing-a-group-member')"
  >
    <ListItemSection class="pl-6"> Removing a group member </ListItemSection>
  </ListItem>
</template>

<script setup lang="ts">
import Gap from 'src/shared/components/Gap.vue';
import ListItem from 'src/shared/components/list/ListItem.vue';
import ListItemSection from 'src/shared/components/list/ListItemSection.vue';
import { scrollToAnchor } from 'src/shared/utils/scroll-to-anchor';
</script>

<style scoped lang="scss">
[data-slot='list-item'] {
  height: 40px;
}
</style>
