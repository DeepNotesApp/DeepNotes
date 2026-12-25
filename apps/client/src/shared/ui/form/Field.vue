<template>
  <div class="grid min-w-0 content-start gap-1.5">
    <div
      v-if="label"
      class="flex items-center gap-1"
    >
      <label
        :for="id"
        class="text-sm font-medium compact:text-xs compact:font-normal compact:text-muted-foreground"
      >
        {{ label }}
      </label>

      <HelpIcon
        v-if="help"
        :text="help"
      />
    </div>

    <slot></slot>

    <div
      v-if="error"
      :id="`${id}-error`"
      role="alert"
      class="text-sm text-destructive compact:text-xs"
    >
      {{ error }}
    </div>

    <div
      v-if="hint"
      :id="`${id}-hint`"
      class="text-sm text-muted-foreground compact:text-xs"
    >
      {{ hint }}
    </div>
  </div>
</template>

<script setup lang="ts">
import HelpIcon from 'src/shared/ui/tooltip/HelpIcon.vue';

import type { FieldProps } from './field';

// What is around a control: its label above; what is wrong and what it is for
// below. The fields of this folder have it built in.
defineProps<FieldProps & { id: string }>();
</script>
