<template>
  <div class="grid w-full max-w-80 justify-items-center gap-5">
    <div class="grid gap-1.5">
      <h1 class="m-0 text-lg font-semibold text-balance">{{ title }}</h1>

      <div
        v-if="$slots.default"
        class="text-sm text-balance text-muted-foreground"
      >
        <slot></slot>
      </div>
    </div>

    <div
      v-if="$slots.actions"
      class="grid w-full gap-2"
    >
      <slot name="actions"></slot>
    </div>
  </div>
</template>

<script setup lang="ts">
// Instead of a page that cannot be shown: what is the matter, and what can be
// done about it
defineProps<{ title: string }>();
</script>
