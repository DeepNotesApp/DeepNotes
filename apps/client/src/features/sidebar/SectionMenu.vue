<template>
  <button
    type="button"
    class="section-menu"
    :aria-label="label"
    @click.stop
  >
    <AppIcon name="mdi-dots-horizontal" />

    <q-menu
      auto-close
      anchor="bottom right"
      self="top right"
    >
      <q-list style="min-width: 200px">
        <slot></slot>
      </q-list>
    </q-menu>
  </button>
</template>

<script setup lang="ts">
import AppIcon from 'src/shared/components/AppIcon.vue';
defineProps<{ label: string }>();
</script>

<style scoped>
.section-menu {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: var(--radius);
  background: none;
  color: var(--muted-foreground);
  cursor: pointer;
}
.section-menu:hover {
  background: var(--hover);
  color: var(--foreground);
}
</style>
