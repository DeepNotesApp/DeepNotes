<template>
  <IconButton
    tooltip="Copy"
    side="top"
    icon="mdi-content-copy"
    class="text-muted-foreground hover:text-foreground"
    @click="copy"
  />
</template>

<script setup lang="ts">
import { setClipboardText } from '@stdlib/misc';
import { showToast } from 'src/shared/ui/toast';

import IconButton from './IconButton.vue';

const props = defineProps<{ text: string }>();

async function copy() {
  await setClipboardText(props.text);

  showToast({ message: 'Copied to clipboard.', type: 'positive' });
}
</script>
