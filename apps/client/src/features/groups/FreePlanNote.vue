<template>
  <div
    v-if="onFreePlan"
    class="pt-3 text-[0.8125rem] leading-snug text-muted-foreground"
  >
    On the free plan you can read the notes of a group. Editing them needs Pro.
    <a
      :href="multiModePath('/pricing')"
      target="_blank"
      class="underline underline-offset-2"
      >See plans</a
    >
  </div>
</template>

<script setup lang="ts">
import { useRealtimeContext } from 'src/core/realtime/context';
import { authStore } from 'src/core/stores';
import { multiModePath } from 'src/shared/utils/misc';
import { computed } from 'vue';

const realtimeCtx = useRealtimeContext();

const onFreePlan = computed(
  () => realtimeCtx.hget('user', authStore().userId, 'plan') === 'basic',
);
</script>
