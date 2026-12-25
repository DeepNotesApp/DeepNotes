<template>
  <div
    v-if="onFreePlan"
    class="text-sm text-muted-foreground"
  >
    On the free plan you can read the notes of a group. Editing them needs Pro.
    <a
      href="/pricing"
      target="_blank"
      class="underline underline-offset-2"
      >See plans</a
    >
  </div>
</template>

<script setup lang="ts">
import { useRealtimeContext } from 'src/core/realtime/context';
import { authStore } from 'src/core/stores';
import { computed } from 'vue';

const realtimeCtx = useRealtimeContext();

const onFreePlan = computed(
  () => realtimeCtx.hget('user', authStore().userId, 'plan') === 'basic',
);
</script>
