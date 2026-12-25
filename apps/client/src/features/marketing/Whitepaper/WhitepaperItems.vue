<template>
  <ContentsList :sections="SECTIONS" />
</template>

<script setup lang="ts">
import ContentsList from '../layout/ContentsList.vue';

const SECTIONS = [
  {
    label: 'Overview',
    anchor: 'overview',
    children: [
      { label: 'Encryption practices', anchor: 'encryption-practices' },
      { label: 'Encryption key hierarchy', anchor: 'encryption-key-hierarchy' },
      { label: 'Realtime collaboration', anchor: 'live-collaboration' },
      {
        label: 'Password protected groups',
        anchor: 'password-protected-groups',
      },
      { label: 'Public groups', anchor: 'public-groups' },
    ],
  },
  {
    label: 'Operations',
    anchor: 'operations',
    children: [
      { label: 'Registering a user', anchor: 'registering-a-user' },
      { label: 'Authenticating a user', anchor: 'authenticating-a-user' },
      { label: 'Refreshing a session', anchor: 'refreshing-a-session' },
      { label: 'Adding a group member', anchor: 'adding-a-group-member' },
      { label: 'Removing a group member', anchor: 'removing-a-group-member' },
    ],
  },
];
</script>
