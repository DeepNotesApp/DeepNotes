<template>
  <div class="loading-overlay">
    <div
      style="position: absolute; top: 0; right: 0; bottom: 0; left: 0"
      :style="frameStyle"
    >
      <q-circular-progress
        indeterminate
        size="lg"
      />

      <div
        v-if="slow"
        class="slow-hint"
      >
        <div>This is taking longer than usual. Check your connection.</div>

        <q-btn
          flat
          no-caps
          color="primary"
          label="Reload"
          @click="reload"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { StyleValue } from 'vue';
import { onBeforeUnmount, ref } from 'vue';

const SLOW_AFTER_MS = 10_000;

const props = defineProps<{
  frameStyle?: StyleValue;
  /** Say so, and offer to reload, when the wait is long. */
  hintWhenSlow?: boolean;
}>();

const slow = ref(false);

const timer = props.hintWhenSlow
  ? setTimeout(() => (slow.value = true), SLOW_AFTER_MS)
  : undefined;

onBeforeUnmount(() => clearTimeout(timer));

const reload = () => window.location.reload();
</script>

<style scoped>
.loading-overlay {
  position: absolute;

  left: 0;
  top: 0;
  right: 0;
  bottom: 0;

  background-color: var(--canvas);

  z-index: 2147483646;

  pointer-events: none;
}

.q-circular-progress {
  transform: translate(-50%, -50%);

  left: 50%;
  top: 50%;
}

.slow-hint {
  position: absolute;
  top: calc(50% + 48px);
  left: 16px;
  right: 16px;

  text-align: center;

  pointer-events: auto;
}
</style>
