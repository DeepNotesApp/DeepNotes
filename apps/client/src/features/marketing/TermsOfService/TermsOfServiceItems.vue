<template>
  <q-item
    clickable
    dense
    style="font-weight: 500; font-size: 15px"
    @click="scrollToAnchor('legal-entity-status')"
  >
    <q-item-section>Legal Entity Status</q-item-section>
  </q-item>

  <q-item
    clickable
    dense
    style="font-weight: 500; font-size: 15px"
    @click="scrollToAnchor('user-responsibility')"
  >
    <q-item-section>User Responsibility</q-item-section>
  </q-item>

  <q-item
    clickable
    dense
    style="font-weight: 500; font-size: 15px"
    @click="scrollToAnchor('acceptable-use')"
  >
    <q-item-section>Acceptable use</q-item-section>
  </q-item>

  <q-item
    clickable
    dense
    style="font-weight: 500; font-size: 15px"
    @click="scrollToAnchor('subscription-and-refunds')"
  >
    <q-item-section>Subscription and refunds</q-item-section>
  </q-item>

  <q-item
    clickable
    dense
    style="font-weight: 500; font-size: 15px"
    @click="scrollToAnchor('account-suspension')"
  >
    <q-item-section>Account suspension</q-item-section>
  </q-item>

  <q-item
    clickable
    dense
    style="font-weight: 500; font-size: 15px"
    @click="scrollToAnchor('limitation-of-liability')"
  >
    <q-item-section>Limitation of liability</q-item-section>
  </q-item>

  <q-item
    clickable
    dense
    style="font-weight: 500; font-size: 15px"
    @click="scrollToAnchor('contact-information')"
  >
    <q-item-section>Contact information</q-item-section>
  </q-item>
</template>

<script setup lang="ts">
import { scrollToAnchor } from 'src/shared/utils/scroll-to-anchor';
</script>

<style scoped lang="scss">
.q-item {
  height: 40px;
}
</style>
