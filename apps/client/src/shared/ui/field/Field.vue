<template>
  <div class="grid gap-1.5">
    <label
      :for="id"
      class="text-sm font-medium"
    >
      {{ label }}
    </label>

    <slot></slot>

    <div
      v-if="error"
      :id="`${id}-error`"
      role="alert"
      class="text-[0.8125rem] leading-snug text-destructive"
    >
      {{ error }}
    </div>

    <div
      v-if="hint"
      :id="`${id}-hint`"
      class="text-[0.8125rem] leading-snug text-muted-foreground"
    >
      {{ hint }}
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  /** The id of the control in the slot */
  id: string;
  label: string;
  /** The control points at it with `aria-describedby="<id>-hint"` */
  hint?: string;
  /** What is wrong with what was entered */
  error?: string;
}>();
</script>
