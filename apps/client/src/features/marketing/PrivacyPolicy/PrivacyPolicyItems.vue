<template>
  <ContentsList :sections="SECTIONS" />
</template>

<script setup lang="ts">
import ContentsList from '../layout/ContentsList.vue';

const SECTIONS = [
  { label: 'Data collection', anchor: 'data-collection' },
  { label: 'Data protection', anchor: 'data-protection' },
  { label: 'Data storage', anchor: 'data-storage' },
  { label: 'Data processing', anchor: 'data-processing' },
  { label: 'Cookies', anchor: 'cookies' },
  { label: 'User rights', anchor: 'user-rights' },
  { label: 'Contact', anchor: 'contact' },
];
</script>
