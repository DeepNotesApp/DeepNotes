<template>
  <div class="flex w-full">
    <Button
      :icon="icon"
      :disabled="disabled"
      class="min-w-0 flex-1 rounded-r-none"
      @click="run"
    >
      {{ label }}
    </Button>

    <Menu align="end">
      <template #trigger>
        <Button
          size="icon"
          icon="mdi-chevron-down"
          :disabled="disabled"
          aria-label="More options"
          class="rounded-l-none border-l-primary-foreground/30"
        />
      </template>

      <slot></slot>
    </Menu>
  </div>
</template>

<script setup lang="ts">
import { Menu } from 'src/shared/ui/menu';
import { handleError } from 'src/shared/utils/misc';

import Button from './Button.vue';

// A main action with a small second half that opens other ways to do it
const props = defineProps<{
  label: string;
  icon?: string;
  disabled?: boolean;
  /** What the main half does. The user is told when it fails. */
  action: () => unknown;
}>();

async function run() {
  try {
    await props.action();
  } catch (error) {
    handleError(error);
  }
}
</script>
