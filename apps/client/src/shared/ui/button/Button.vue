<template>
  <component
    :is="as"
    :type="as === 'button' ? type : undefined"
    :class="cn(buttonVariants({ variant, size }), $attrs.class as string)"
  >
    <slot></slot>
  </component>
</template>

<script setup lang="ts">
import { cn } from '../utils';
import { type ButtonVariants, buttonVariants } from './variants';

defineOptions({ inheritAttrs: true });

withDefaults(
  defineProps<{
    /** 'button', 'a', or a component such as RouterLink */
    as?: string | object;
    type?: 'button' | 'submit' | 'reset';
    variant?: ButtonVariants['variant'];
    size?: ButtonVariants['size'];
  }>(),
  { as: 'button', type: 'button', variant: 'default', size: 'default' },
);
</script>
