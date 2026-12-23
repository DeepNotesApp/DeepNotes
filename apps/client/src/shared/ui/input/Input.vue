<template>
  <!-- 16px text: iOS zooms into a focused field with smaller text (the `!`
       beats the `font: inherit` that Quasar gives inputs).
       Focus is an outline: App.vue turns every box-shadow off. -->
  <input
    ref="inputRef"
    v-model="model"
    :class="
      cn(
        'h-11 w-full min-w-0 rounded-md border border-input bg-background px-3 text-base! text-foreground transition-colors hover:border-muted-foreground focus:border-ring focus:outline-1 focus:outline-ring aria-invalid:border-destructive',
        $attrs.class as string,
      )
    "
  />
</template>

<script setup lang="ts">
import { ref } from 'vue';

import { cn } from '../utils';

const model = defineModel<string>({ required: true });

const inputRef = ref<HTMLInputElement>();

defineExpose({ focus: () => inputRef.value?.focus() });
</script>
