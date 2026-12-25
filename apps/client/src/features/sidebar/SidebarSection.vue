<template>
  <section class="sidebar-section">
    <header class="header">
      <button
        type="button"
        class="toggle"
        :aria-expanded="open"
        @click="open = !open"
      >
        <AppIcon
          name="mdi-chevron-right"
          class="chevron text-base/none"
          :class="{ open }"
        />

        {{ title }}
      </button>

      <div class="actions">
        <slot name="actions"></slot>
      </div>
    </header>

    <div v-show="open">
      <slot></slot>
    </div>
  </section>
</template>

<script setup lang="ts">
import AppIcon from 'src/shared/components/AppIcon.vue';
// A titled, collapsible block of the left sidebar. Every block collapses on
// its own and the whole sidebar scrolls, so there is nothing to resize.
defineProps<{ title: string }>();

const open = defineModel<boolean>('open', { default: true });
</script>

<style scoped>
.sidebar-section {
  padding: 0 8px 12px;
}

.header {
  position: relative;
  display: flex;
  align-items: center;
  height: 28px;
}

.toggle {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 2px;
  height: 100%;
  margin-left: -4px;
  padding: 0 4px;
  border: 0;
  border-radius: var(--radius);
  background: none;
  color: var(--muted-foreground);
  font-size: var(--text-xs);
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}
.toggle:hover {
  background: var(--hover);
}

.chevron {
  transition: transform 0.15s;
}
.chevron.open {
  transform: rotate(90deg);
}

.actions {
  position: absolute;
  right: 0;
  opacity: 0;
  transition: opacity 0.15s;
}
.sidebar-section:hover .actions,
.actions:focus-within {
  opacity: 1;
}
/* No hover on a touch screen: the actions are always there. Revealing them on
   hover makes iOS spend the first tap on that, so the section does not toggle */
@media (hover: none) {
  .actions {
    opacity: 1;
  }
}
</style>
