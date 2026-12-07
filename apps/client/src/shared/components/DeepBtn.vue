<template>
  <q-btn
    :loading="loading"
    v-bind="{
      ...$attrs,

      onClick: (...args) => onClick(args, $attrs),
    }"
  >
    <slot></slot>
  </q-btn>
</template>

<script lang="ts">
export default {
  inheritAttrs: false,
};

export interface DeepBtnProps extends /* @vue-ignore */ QBtnProps {
  delay?: boolean;
}
</script>

<script setup lang="ts">
import { sleep } from '@stdlib/misc';
import type { QBtnProps } from 'quasar';
import { mainLogger } from 'src/shared/utils/logger';
import { ref } from 'vue';

const props = defineProps<DeepBtnProps>();

const loading = ref(false);

async function onClick(args: any[], attrs: any) {
  if (attrs.onClick == null) {
    return;
  }

  args[0].preventDefault();

  loading.value = true;

  if (props.delay) {
    await sleep(500);
  }

  try {
    await attrs.onClick(...args);
  } catch (error) {
    mainLogger.error(error);
  }

  loading.value = false;
}
</script>

<style scoped>
.q-btn:not(.q-btn--round) {
  border-radius: 6px;
}

.q-btn.bg-secondary {
  background-color: transparent !important;

  border: 1px solid var(--input);
}

.q-btn.bg-negative {
  background-color: transparent !important;

  border: 1px solid color-mix(in srgb, var(--destructive) 45%, transparent);

  color: var(--destructive) !important;
}
</style>

<style>
.q-btn {
  text-transform: none;
}
</style>
