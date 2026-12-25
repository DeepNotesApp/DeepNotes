<template>
  <ListItem
    clickable
    :to="{ name: 'account/general' }"
  >
    <ListItemSection avatar>
      <AppIcon name="mdi-cog" />
    </ListItemSection>
    <ListItemSection>General</ListItemSection>
  </ListItem>

  <ListItem
    clickable
    :to="{ name: 'account/billing' }"
  >
    <ListItemSection avatar>
      <AppIcon name="mdi-cash-multiple" />
    </ListItemSection>
    <ListItemSection>Billing</ListItemSection>
  </ListItem>

  <ListItem
    clickable
    :to="{ name: 'account/security' }"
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
import ListItem from 'src/shared/ui/list/ListItem.vue';
import ListItemSection from 'src/shared/ui/list/ListItemSection.vue';
</script>
