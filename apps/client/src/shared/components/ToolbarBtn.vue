<template>
  <Tooltip
    :text="tooltip"
    side="bottom"
  >
    <button
      v-bind="$attrs"
      type="button"
      data-slot="toolbar-button"
      class="relative grid size-8 flex-none cursor-pointer place-items-center rounded-md border-0 bg-transparent p-0 text-foreground hover:bg-hover disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent"
      :class="active && 'bg-hover-strong hover:bg-hover-strong'"
      :disabled="disable"
      :aria-label="tooltip?.split('\n')[0]"
      :aria-pressed="active"
    >
      <AppIcon :name="icon" />

      <slot></slot>
    </button>
  </Tooltip>
</template>

<script setup lang="ts">
import AppIcon from 'src/shared/components/AppIcon.vue';
import { Tooltip } from 'src/shared/ui/tooltip';

// The one icon button of the interface chrome: always 32px, icon 18px. Sizes
// tuned per icon are what makes some icons look bigger than others.
defineOptions({ inheritAttrs: false });

withDefaults(
  defineProps<{
    icon: string;
    /** Its first line is also what the button is called */
    tooltip?: string;
    /** Pressed look, for a toggle; left out when it is not one */
    active?: boolean;
    disable?: boolean;
  }>(),
  { active: undefined },
);
</script>
