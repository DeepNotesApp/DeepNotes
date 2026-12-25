<template>
  <ContentsList :sections="SECTIONS" />
</template>

<script setup lang="ts">
import ContentsList from '../layout/ContentsList.vue';

const SECTIONS = [
  { label: 'Legal Entity Status', anchor: 'legal-entity-status' },
  { label: 'User Responsibility', anchor: 'user-responsibility' },
  { label: 'Acceptable use', anchor: 'acceptable-use' },
  { label: 'Subscription and refunds', anchor: 'subscription-and-refunds' },
  { label: 'Account suspension', anchor: 'account-suspension' },
  { label: 'Limitation of liability', anchor: 'limitation-of-liability' },
  { label: 'Contact information', anchor: 'contact-information' },
];
</script>
