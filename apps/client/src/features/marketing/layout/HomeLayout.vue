<template>
  <div class="home-layout relative flex min-h-full flex-col">
    <Header></Header>

    <main class="isolate flex-1 pt-16">
      <router-view />
    </main>

    <Footer></Footer>
  </div>
</template>

<script setup lang="ts">
import Footer from './Footer.vue';
import Header from './Header/Header.vue';
</script>

<style lang="scss">
.home-header {
  background: color-mix(in srgb, var(--background) 86%, transparent);
  color: var(--foreground);
  backdrop-filter: blur(12px);
}
</style>

<style scoped lang="scss">
.home-layout {
  :deep() {
    img {
      max-width: 100%;
    }
  }
}
</style>
