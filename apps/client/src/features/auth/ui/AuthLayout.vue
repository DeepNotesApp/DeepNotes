<template>
  <div>
    <div class="mx-auto w-full max-w-[26rem] px-4 py-12 sm:py-20">
      <div class="mb-8 text-center">
        <h1 class="auth-title">{{ title }}</h1>

        <div
          v-if="subtitle"
          class="mt-2 leading-relaxed text-balance text-muted-foreground"
        >
          {{ subtitle }}
        </div>
      </div>

      <Card class="p-6 sm:p-8">
        <slot></slot>
      </Card>

      <div
        v-if="$slots.footer"
        class="mt-6 text-center text-sm text-muted-foreground"
      >
        <slot name="footer"></slot>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import Card from 'src/shared/ui/card/Card.vue';

defineProps<{ title: string; subtitle?: string }>();
</script>

<style scoped>
.auth-title {
  margin: 0;
  font-size: var(--text-3xl);
  font-weight: 650;
  line-height: 1.2;
  letter-spacing: -0.03em;
}
</style>
