<template>
  <Tooltip
    :text="text"
    on-press
  >
    <button
      v-bind="$attrs"
      type="button"
      class="inline-grid cursor-help place-items-center rounded-full border-0 bg-transparent p-0 align-middle text-muted-foreground hover:text-foreground"
      aria-label="Help"
    >
      <AppIcon
        :name="icon"
        size="16px"
      />
    </button>
  </Tooltip>
</template>

<script setup lang="ts">
import AppIcon from 'src/shared/components/AppIcon.vue';
import { Tooltip } from 'src/shared/ui/tooltip';

// An icon that explains what is beside it: on hover, with the keyboard, and
// when pressed (a phone has no hover)
defineOptions({ inheritAttrs: false });

withDefaults(defineProps<{ text: string; icon?: string }>(), {
  icon: 'mdi-information',
});
</script>
