<template>
  <q-layout
    class="home-layout"
    view="hHh Lpr fff"
  >
    <Header></Header>

    <q-page-container>
      <router-view />
    </q-page-container>

    <Footer></Footer>
  </q-layout>
</template>

<script setup lang="ts">
import Footer from './Footer.vue';
import Header from './Header/Header.vue';
</script>

<style>
body {
  background-color: var(--background) !important;
}
</style>

<style lang="scss">
.home-header.q-header {
  background: color-mix(in srgb, var(--background) 86%, transparent);
  color: var(--foreground);
  backdrop-filter: blur(12px);
}
</style>

<style scoped lang="scss">
.home-layout {
  :deep() {
    a:not(.q-hoverable) {
      text-decoration: none;

      color: var(--link);

      cursor: pointer;

      &:hover {
        color: var(--link);
      }
    }

    img {
      max-width: 100%;
    }

    .toolbar-btn {
      height: 46px;

      font-size: 15px;
      font-weight: normal;
      text-transform: none;
    }
  }
}
</style>
