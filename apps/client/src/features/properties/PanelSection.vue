<template>
  <section
    class="grid gap-2 px-4 py-3 [&+&]:border-t [&+&]:border-sidebar-border"
  >
    <header
      v-if="title"
      class="flex min-h-5 items-center justify-between"
    >
      <h3 class="m-0 text-xs font-semibold text-muted-foreground">
        {{ title }}
      </h3>

      <!-- Such as the switch that turns all of it on -->
      <slot name="action"></slot>
    </header>

    <div
      v-if="$slots.default"
      class="grid gap-x-2"
      :class="columns ? 'grid-cols-2 gap-y-2' : 'grid-cols-1 gap-y-2'"
    >
      <slot></slot>
    </div>
  </section>
</template>

<script setup lang="ts">
// A titled group of the properties panel. Spacing lives here, so the panels do
// not space their controls themselves.
defineProps<{ title?: string; columns?: boolean }>();
</script>
