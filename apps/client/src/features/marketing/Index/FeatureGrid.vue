<template>
  <ul class="feature-grid">
    <Card
      v-for="feature in FEATURES"
      :key="feature.title"
      as="li"
      class="feature"
    >
      <span class="feature-icon">
        <component
          :is="feature.icon"
          :size="20"
          :stroke-width="1.75"
        />
      </span>

      <h3 class="feature-title">
        {{ feature.title }}

        <Badge
          v-if="feature.pro"
          class="ml-1 px-2 py-0 align-middle text-xs"
        >
          Pro
        </Badge>
      </h3>

      <p class="feature-text">{{ feature.text }}</p>
    </Card>
  </ul>
</template>

<script setup lang="ts">
import { Code, Layers, Link, Lock, Orbit, Users } from '@lucide/vue';
import Badge from 'src/shared/ui/badge/Badge.vue';
import Card from 'src/shared/ui/card/Card.vue';

// Held to docs/ground-truth/claims.md
const FEATURES = [
  {
    icon: Orbit,
    title: 'Infinite canvas',
    text: 'Place notes anywhere and zoom freely. No lines to fill, no grid to obey.',
  },
  {
    icon: Layers,
    title: 'Notes inside notes',
    text: 'Any note can hold other notes, as deep as your ideas go. Collapse it to hide what is inside.',
  },
  {
    icon: Link,
    title: 'Linked pages, no folders',
    text: 'Give a note a page of its own. Pages link to pages, so there is no folder tree to keep in order.',
  },
  {
    icon: Lock,
    title: 'End-to-end encrypted',
    text: 'Your notes are encrypted in your browser before they are sent. On the free plan too.',
  },
  {
    icon: Users,
    title: 'Realtime collaboration',
    pro: true,
    text: 'Share a group of pages, choose who can edit, and see changes as they happen.',
  },
  {
    icon: Code,
    title: 'Open source',
    text: 'The code is public, so anyone can read how notes are protected.',
  },
];
</script>

<style scoped>
.feature-grid {
  list-style: none;
  margin: 0;
  padding: 0;

  display: grid;
  gap: 16px;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
}

.feature-icon {
  display: inline-grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: var(--radius-small);
  background: var(--accent);
  color: var(--accent-foreground);
}

.feature-title {
  margin: 16px 0 6px;
  font-size: var(--text-base);
  font-weight: 600;
  letter-spacing: -0.01em;
}

.feature-text {
  margin: 0;
  color: var(--muted-foreground);
  font-size: var(--text-sm);
  line-height: 1.55;
}
</style>
