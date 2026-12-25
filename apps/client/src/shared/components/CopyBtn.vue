<template>
  <q-icon
    name="mdi-content-copy"
    size="23px"
    class="cursor-pointer"
    style="margin-right: -3px"
    @click="
      async () => {
        await setClipboardText(text);

        showToast({
          message: 'Copied to clipboard.',
          type: 'positive',
        });
      }
    "
  >
    <q-tooltip
      anchor="top middle"
      self="bottom middle"
      transition-show="jump-up"
      transition-hide="jump-down"
    >
      Copy
    </q-tooltip>
  </q-icon>
</template>

<script setup lang="ts">
import { setClipboardText } from '@stdlib/misc';
import type { QIconProps } from 'quasar';
import { showToast } from 'src/shared/ui/toast';

interface Props extends /* @vue-ignore */ QIconProps {
  text: string;
}

defineProps<Props>();
</script>
