<template>
  <section class="panel-section">
    <h3
      v-if="title"
      class="heading"
    >
      {{ title }}
    </h3>

    <div
      class="body"
      :class="{ columns }"
    >
      <slot></slot>
    </div>
  </section>
</template>

<script setup lang="ts">
// A titled group of the properties panel. Spacing lives here, so the panels
// do not need Gap elements or separators between their controls.
defineProps<{ title?: string; columns?: boolean }>();
</script>

<style scoped>
.panel-section {
  padding: 12px 16px;
}
.panel-section + .panel-section {
  border-top: 1px solid var(--sidebar-border);
}

.body.columns {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

/* Checkboxes with short labels: two per line */
.body :deep(.check-grid) {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

/* Checkboxes with long labels: one per line */
.body :deep(.check-row) {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.panel-section.meta {
  color: var(--muted-foreground);
  font-size: 12px;
}
.panel-section.meta :deep(span) {
  font-size: 12px !important;
}
.panel-section.meta :deep(b) {
  font-weight: 500;
}
.panel-section.meta .body {
  gap: 2px;
}

.heading {
  margin: 0 0 8px;
  color: var(--muted-foreground);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.5;
  letter-spacing: 0;
}

.body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
