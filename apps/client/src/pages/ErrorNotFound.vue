<template>
  <div
    class="not-found"
    data-page="not-found"
  >
    <p class="code">404</p>

    <h1 class="message">This page does not exist</h1>

    <Button
      :as="RouterLink"
      class="home"
      :to="{ name: 'home' }"
    >
      Go home
    </Button>
  </div>
</template>

<script lang="ts">
export default defineComponent({
  name: 'ErrorNotFound',
});
</script>

<script setup lang="ts">
import Button from 'src/shared/ui/button/Button.vue';
import { defineComponent } from 'vue';
import { RouterLink } from 'vue-router';
</script>

<style scoped>
.not-found {
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: var(--background);
  color: var(--foreground);
  text-align: center;
}

.code {
  margin: 0;
  color: var(--muted-foreground);
  font-size: 6rem;
  font-weight: 650;
  line-height: 1;
  letter-spacing: -0.04em;
}

.message {
  margin: 16px 0 32px;
  font-size: 1.5rem;
  font-weight: 600;
  letter-spacing: -0.02em;
}
</style>
