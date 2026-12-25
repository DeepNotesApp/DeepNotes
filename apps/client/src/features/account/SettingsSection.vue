<template>
  <section
    class="settings-section"
    :class="{ danger }"
  >
    <h2 class="title">{{ title }}</h2>

    <p
      v-if="description"
      class="description"
    >
      {{ description }}
    </p>

    <div class="body">
      <slot></slot>
    </div>
  </section>
</template>

<script setup lang="ts">
// One block of the account pages: a heading, what it is for, and its controls
defineProps<{
  title: string;
  description?: string;
  danger?: boolean;
}>();
</script>

<style scoped>
.settings-section {
  padding: 24px;
  border: 1px solid var(--border);
  border-radius: var(--radius-surface);
  background: var(--card);
}
.settings-section.danger {
  border-color: color-mix(in srgb, var(--destructive) 40%, var(--border));
}
.settings-section + .settings-section {
  margin-top: 20px;
}

.title {
  margin: 0;
  font-size: var(--text-base);
  font-weight: 600;
  letter-spacing: -0.01em;
}
.danger .title {
  color: var(--destructive);
}

.description {
  margin: 4px 0 0;
  color: var(--muted-foreground);
  font-size: var(--text-sm);
  line-height: 1.5;
}

.body {
  margin-top: 20px;
}

/* Fields and buttons of every section share one width */
.body :deep(form) {
  max-width: 360px;
}
</style>
