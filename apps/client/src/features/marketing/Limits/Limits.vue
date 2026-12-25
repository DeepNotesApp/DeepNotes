<template>
  <div class="pt-24 pb-32 text-base">
    <ResponsiveContainer class="max-w-250">
      <h1 class="display-title left">What DeepNotes can’t do</h1>

      <div class="prose mt-6">
        <p>
          Every tool has limits, and some of DeepNotes’ come directly from its
          best feature: your notes are encrypted on your device, so the server
          can’t read them, and a server that can’t read your notes can’t search
          them, rebuild them after you forget your password, or hand them to a
          program that wants to read them.
        </p>

        <p>
          Here is the list, so you can decide before you spend time on it. If
          one of these is a deal breaker, another tool will serve you better:
          the <router-link :to="{ name: 'compare' }">comparison</router-link>
          says where.
        </p>
      </div>

      <ul class="mt-10 grid gap-4 p-0">
        <Card
          v-for="limit in LIMITS"
          :key="limit.title"
          as="li"
          class="list-none p-5"
        >
          <h2 class="limit-title">{{ limit.title }}</h2>

          <p class="limit-detail">{{ limit.detail }}</p>

          <p class="limit-why">{{ limit.why }}</p>
        </Card>
      </ul>

      <div class="prose mt-10">
        <p>
          Missing something that is not on this list? Write to
          <a href="mailto:contact@deepnotes.app">contact@deepnotes.app</a>. Read
          the
          <router-link :to="{ name: 'whitepaper' }">whitepaper</router-link>
          for how the encryption works, or
          <router-link :to="{ name: 'register' }">try it for free</router-link>.
        </p>
      </div>
    </ResponsiveContainer>
  </div>
</template>

<script setup lang="ts">
import ResponsiveContainer from 'src/shared/components/ResponsiveContainer.vue';
import Card from 'src/shared/ui/card/Card.vue';
import { useMeta } from 'src/shared/utils/use-meta';

import { LIMITS } from './limits';

useMeta(() => ({
  title: 'What DeepNotes can’t do - DeepNotes',
  meta: {
    description: {
      name: 'description',
      content:
        'The honest list of what DeepNotes does not do: no offline editing, no search across pages, no password recovery, web only. And why.',
    },
  },
}));
</script>

<style scoped>
.limit-title {
  margin: 0;
  font-size: var(--text-base);
  font-weight: 650;
}

.limit-detail {
  margin: 0.5rem 0 0;
  line-height: 1.6;
}

.limit-why {
  margin: 0.5rem 0 0;
  line-height: 1.6;
  color: var(--muted-foreground);
}
</style>
