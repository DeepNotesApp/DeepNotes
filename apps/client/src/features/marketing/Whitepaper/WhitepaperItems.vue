<template>
  <ListItem
    clickable
    style="font-weight: bold; font-size: 18px"
    @click="scrollToAnchor('overview')"
  >
    <ListItemSection>Overview</ListItemSection>
  </ListItem>

  <ListItem
    clickable
    @click="scrollToAnchor('encryption-practices')"
  >
    <ListItemSection style="padding-left: 24px">
      Encryption practices
    </ListItemSection>
  </ListItem>

  <ListItem
    clickable
    @click="scrollToAnchor('encryption-key-hierarchy')"
  >
    <ListItemSection style="padding-left: 24px">
      Encryption key hierarchy
    </ListItemSection>
  </ListItem>

  <ListItem
    clickable
    @click="scrollToAnchor('live-collaboration')"
  >
    <ListItemSection style="padding-left: 24px">
      Realtime collaboration
    </ListItemSection>
  </ListItem>

  <ListItem
    clickable
    @click="scrollToAnchor('password-protected-groups')"
  >
    <ListItemSection style="padding-left: 24px">
      Password protected groups
    </ListItemSection>
  </ListItem>

  <ListItem
    clickable
    @click="scrollToAnchor('public-groups')"
  >
    <ListItemSection style="padding-left: 24px">
      Public groups
    </ListItemSection>
  </ListItem>

  <Gap style="height: 16px" />

  <ListItem
    clickable
    style="font-weight: bold; font-size: 18px"
    @click="scrollToAnchor('operations')"
  >
    <ListItemSection>Operations</ListItemSection>
  </ListItem>

  <ListItem
    clickable
    @click="scrollToAnchor('registering-a-user')"
  >
    <ListItemSection style="padding-left: 24px">
      Registering a user
    </ListItemSection>
  </ListItem>

  <ListItem
    clickable
    @click="scrollToAnchor('authenticating-a-user')"
  >
    <ListItemSection style="padding-left: 24px">
      Authenticating a user
    </ListItemSection>
  </ListItem>

  <ListItem
    clickable
    @click="scrollToAnchor('refreshing-a-session')"
  >
    <ListItemSection style="padding-left: 24px">
      Refreshing a session
    </ListItemSection>
  </ListItem>

  <ListItem
    clickable
    @click="scrollToAnchor('adding-a-group-member')"
  >
    <ListItemSection style="padding-left: 24px">
      Adding a group member
    </ListItemSection>
  </ListItem>

  <ListItem
    clickable
    @click="scrollToAnchor('removing-a-group-member')"
  >
    <ListItemSection style="padding-left: 24px">
      Removing a group member
    </ListItemSection>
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
