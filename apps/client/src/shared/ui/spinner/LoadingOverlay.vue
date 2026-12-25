<template>
  <div class="loading-overlay">
    <div
      class="absolute top-0 right-0 bottom-0 left-0"
      :style="frameStyle"
    >
      <div class="absolute inset-0 grid place-items-center">
        <Spinner :size="38" />
      </div>

      <div
        v-if="slow"
        class="slow-hint"
      >
        <div>This is taking longer than usual. Check your connection.</div>

        <Button
          variant="outline"
          class="mt-3"
          @click="reload"
        >
          Reload
        </Button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import Button from 'src/shared/ui/button/Button.vue';
import { Spinner } from 'src/shared/ui/spinner';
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

.slow-hint {
  position: absolute;
  top: calc(50% + 48px);
  left: 16px;
  right: 16px;

  text-align: center;

  pointer-events: auto;
}
</style>
