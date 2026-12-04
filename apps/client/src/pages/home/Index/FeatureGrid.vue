<template>
  <ul class="feature-grid">
    <li
      v-for="feature in FEATURES"
      :key="feature.title"
      class="feature"
    >
      <span class="feature-icon">
        <component
          :is="feature.icon"
          :size="20"
          :stroke-width="1.75"
        />
      </span>

      <h3 class="feature-title">{{ feature.title }}</h3>

      <p class="feature-text">{{ feature.text }}</p>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { Code, KeyRound, Layers, Lock, Orbit, Users } from '@lucide/vue';

// Same claims the rest of the site makes (help pages, whitepaper)
const FEATURES = [
  {
    icon: Orbit,
    title: 'Infinite canvas',
    text: 'Place notes anywhere and zoom freely. No pages to fill, no grid to obey.',
  },
  {
    icon: Layers,
    title: 'Deep nesting',
    text: 'Notes can hold other notes, as deep as your ideas go. Zoom into a note to work inside it.',
  },
  {
    icon: Lock,
    title: 'End-to-end encrypted',
    text: 'Everything is encrypted on your device before it is sent. Nobody else can read it.',
  },
  {
    icon: Users,
    title: 'Realtime collaboration',
    text: 'Work with your team, or from several devices at once, and see changes as they happen.',
  },
  {
    icon: KeyRound,
    title: 'Password-protected groups',
    text: 'Add a password to a group for an extra layer of protection.',
  },
  {
    icon: Code,
    title: 'Open source',
    text: 'The code is public, so you can read how your notes are protected.',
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

.feature {
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 24px;
  background: var(--card);
}

.feature-icon {
  display: inline-grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: calc(var(--radius) - 2px);
  background: var(--accent);
  color: var(--accent-foreground);
}

.feature-title {
  margin: 16px 0 6px;
  font-size: 1.0625rem;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.feature-text {
  margin: 0;
  color: var(--muted-foreground);
  font-size: 0.9375rem;
  line-height: 1.55;
}
</style>
