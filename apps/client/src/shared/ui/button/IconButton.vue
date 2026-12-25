<template>
  <Tooltip
    :text="tooltip"
    :side="side"
  >
    <button
      v-bind="$attrs"
      type="button"
      data-slot="icon-button"
      :class="
        cn(
          'relative grid size-8 flex-none cursor-pointer place-items-center rounded-md border-0 bg-transparent p-0 text-foreground hover:bg-hover disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent',
          active && 'bg-hover-strong hover:bg-hover-strong',
          $attrs.class as string,
        )
      "
      :disabled="disabled"
      :aria-label="($attrs['aria-label'] as string) ?? tooltip?.split('\n')[0]"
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
import { cn } from 'src/shared/ui/utils';

// The icon button of the interface: always 32px, icon 18px. Sizes tuned per icon
// are what makes some icons look bigger than others. Give it a `tooltip`, or an
// `aria-label` where a tooltip would be in the way.
defineOptions({ inheritAttrs: false });

withDefaults(
  defineProps<{
    icon: string;
    /** Its first line is also what the button is called */
    tooltip?: string;
    /** Pressed look, for a toggle; left out when it is not one */
    active?: boolean;
    disabled?: boolean;
    /** Where the tooltip goes */
    side?: 'top' | 'bottom' | 'left' | 'right';
  }>(),
  { active: undefined, side: 'bottom' },
);
</script>
