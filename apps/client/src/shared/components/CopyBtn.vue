<template>
  <Tooltip text="Copy">
    <button
      type="button"
      class="grid size-8 cursor-pointer place-items-center rounded-md border-0 bg-transparent p-0 text-muted-foreground hover:text-foreground"
      aria-label="Copy"
      @click="copy"
    >
      <AppIcon name="mdi-content-copy" />
    </button>
  </Tooltip>
</template>

<script setup lang="ts">
import { setClipboardText } from '@stdlib/misc';
import AppIcon from 'src/shared/components/AppIcon.vue';
import { showToast } from 'src/shared/ui/toast';
import { Tooltip } from 'src/shared/ui/tooltip';

const props = defineProps<{ text: string }>();

async function copy() {
  await setClipboardText(props.text);

  showToast({ message: 'Copied to clipboard.', type: 'positive' });
}
</script>
