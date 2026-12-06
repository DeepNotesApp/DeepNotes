<template>
  <q-item
    clickable
    dense
    style="font-weight: 500; font-size: 15px"
    @click="scrollToAnchor('data-collection')"
  >
    <q-item-section> Data collection </q-item-section>
  </q-item>

  <q-item
    clickable
    dense
    style="font-weight: 500; font-size: 15px"
    @click="scrollToAnchor('data-protection')"
  >
    <q-item-section> Data protection </q-item-section>
  </q-item>

  <q-item
    clickable
    dense
    style="font-weight: 500; font-size: 15px"
    @click="scrollToAnchor('data-storage')"
  >
    <q-item-section> Data storage </q-item-section>
  </q-item>

  <q-item
    clickable
    dense
    style="font-weight: 500; font-size: 15px"
    @click="scrollToAnchor('data-processing')"
  >
    <q-item-section> Data processing </q-item-section>
  </q-item>

  <q-item
    clickable
    dense
    style="font-weight: 500; font-size: 15px"
    @click="scrollToAnchor('cookies')"
  >
    <q-item-section> Cookies </q-item-section>
  </q-item>

  <q-item
    clickable
    dense
    style="font-weight: 500; font-size: 15px"
    @click="scrollToAnchor('user-rights')"
  >
    <q-item-section> User rights </q-item-section>
  </q-item>

  <q-item
    clickable
    dense
    style="font-weight: 500; font-size: 15px"
    @click="scrollToAnchor('contact')"
  >
    <q-item-section> Contact </q-item-section>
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
