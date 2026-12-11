<template>
  <!-- A grid: Quasar's own `.flex` class wraps, whatever Tailwind says -->
  <div class="grid grid-cols-[auto_1fr] items-start gap-2.5">
    <input
      :id="id"
      v-model="model"
      type="checkbox"
      class="m-0 mt-0.5 size-4 cursor-pointer accent-primary"
      :aria-describedby="hint ? `${id}-hint` : undefined"
    />

    <div class="text-sm leading-snug">
      <label
        :for="id"
        class="cursor-pointer select-none"
      >
        <slot></slot>
      </label>

      <div
        v-if="hint"
        :id="`${id}-hint`"
        class="mt-0.5 text-[0.8125rem] text-muted-foreground"
      >
        {{ hint }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const model = defineModel<boolean>({ required: true });

defineProps<{ id: string; hint?: string }>();
</script>
