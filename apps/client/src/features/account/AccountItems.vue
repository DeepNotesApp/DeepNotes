<template>
  <ListItem
    clickable
    :to="{ name: 'account/general' }"
    style="padding: 16px 20px; font-size: 16px"
  >
    <ListItemSection avatar>
      <AppIcon name="mdi-cog" />
    </ListItemSection>
    <ListItemSection>General</ListItemSection>
  </ListItem>

  <ListItem
    clickable
    :to="{ name: 'account/billing' }"
    style="padding: 16px 20px; font-size: 16px"
  >
    <ListItemSection avatar>
      <AppIcon name="mdi-cash-multiple" />
    </ListItemSection>
    <ListItemSection>Billing</ListItemSection>
  </ListItem>

  <ListItem
    clickable
    :to="{ name: 'account/security' }"
    style="padding: 16px 20px; font-size: 16px"
  >
    <ListItemSection avatar>
      <AppIcon name="mdi-shield" />
    </ListItemSection>
    <ListItemSection>Security</ListItemSection>
  </ListItem>
</template>

<script setup lang="ts"></script>

<script setup lang="ts">
import AppIcon from 'src/shared/components/AppIcon.vue';
import ListItem from 'src/shared/components/list/ListItem.vue';
import ListItemSection from 'src/shared/components/list/ListItemSection.vue';
</script>
