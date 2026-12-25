<template>
  <section
    class="grid gap-4 [&+&]:mt-6 [&+&]:border-t [&+&]:border-border [&+&]:pt-6"
  >
    <h3
      class="m-0 text-sm font-semibold"
      :class="danger && 'text-destructive'"
    >
      {{ title }}
    </h3>

    <slot></slot>
  </section>
</template>

<script setup lang="ts">
// A titled part of a long form or of a page of settings
defineProps<{ title: string; danger?: boolean }>();
</script>
