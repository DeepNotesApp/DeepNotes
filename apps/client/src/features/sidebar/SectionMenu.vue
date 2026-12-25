<template>
  <Menu
    align="end"
    class="min-w-50"
  >
    <template #trigger>
      <button
        type="button"
        class="section-menu"
        :aria-label="label"
        @click.stop
      >
        <AppIcon name="mdi-dots-horizontal" />
      </button>
    </template>

    <slot></slot>
  </Menu>
</template>

<script setup lang="ts">
import AppIcon from 'src/shared/components/AppIcon.vue';
import { Menu } from 'src/shared/ui/menu';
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
