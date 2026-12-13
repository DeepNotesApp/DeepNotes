<template>
  <div
    class="switch"
    role="radiogroup"
    aria-label="Currency"
  >
    <button
      v-for="option in CURRENCIES"
      :key="option"
      type="button"
      role="radio"
      :aria-checked="modelValue === option"
      :aria-label="option.toUpperCase()"
      class="option"
      :class="{ active: modelValue === option }"
      @click="$emit('update:modelValue', option)"
    >
      {{ CURRENCY_SYMBOLS[option] }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { CURRENCIES, type Currency, CURRENCY_SYMBOLS } from '@deeplib/misc';

defineProps<{ modelValue: Currency }>();

defineEmits<{ 'update:modelValue': [value: Currency] }>();
</script>

<style scoped>
.switch {
  display: flex;
  justify-content: center;
  gap: 2px;
}

.option {
  min-width: 44px;
  height: 26px;
  padding: 0 10px;
  border: 1px solid transparent;
  border-radius: var(--radius);
  background: transparent;
  color: var(--muted-foreground);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}
.option:hover {
  color: var(--foreground);
}
.option.active {
  border-color: var(--border);
  background: var(--secondary);
  color: var(--foreground);
}
</style>
