<template>
  <div
    v-if="shown != null"
    class="save-status"
    role="status"
  >
    {{ shown }}
  </div>
</template>

<script setup lang="ts">
import { saveMessage } from 'src/features/canvas/collab/save-message';
import type { Page } from 'src/features/canvas/page';
import { computed, onBeforeUnmount, ref, watch } from 'vue';

const props = defineProps<{ page: Page }>();

// Typing is saved within a moment: only what lasts is worth showing
const SHOW_AFTER_MS = 2000;

const message = computed(() => saveMessage(props.page.saveState));

const shown = ref<string>();
let timer: ReturnType<typeof setTimeout> | undefined;

watch(
  message,
  (text) => {
    if (text == null || shown.value != null) {
      clearTimeout(timer);
      timer = undefined;
      shown.value = text;
    } else {
      // The wait runs from the first sign of trouble, not from the latest
      timer ??= setTimeout(() => {
        timer = undefined;
        shown.value = message.value;
      }, SHOW_AFTER_MS);
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => clearTimeout(timer));
</script>

<style scoped>
.save-status {
  margin-top: 3px;
}
</style>
