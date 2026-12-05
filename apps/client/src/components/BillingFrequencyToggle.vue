<template>
  <div
    class="toggle"
    role="radiogroup"
    aria-label="Billing frequency"
  >
    <button
      v-for="option in OPTIONS"
      :key="option.value"
      type="button"
      role="radio"
      :aria-checked="modelValue === option.value"
      class="option"
      :class="{ active: modelValue === option.value }"
      @click="$emit('update:modelValue', option.value)"
    >
      {{ option.label }}

      <span
        v-if="option.value === 'yearly'"
        class="save"
        >Save 20%</span
      >
    </button>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  modelValue: 'monthly' | 'yearly';
}>();

defineEmits(['update:modelValue']);

const OPTIONS = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
] as const;
</script>

<style scoped>
/* Both options are as wide as the wider one */
.toggle {
  display: inline-grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  padding: 3px;
  border-radius: calc(var(--radius) + 2px);
  background: var(--secondary);
}

.option {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 32px;
  padding: 0 14px;
  border: 0;
  border-radius: var(--radius);
  background: transparent;
  color: var(--muted-foreground);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
}
.option.active {
  background: var(--background);
  color: var(--foreground);
  outline: 1px solid var(--border);
}

.save {
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--accent);
  color: var(--accent-foreground);
  font-size: 11px;
  font-weight: 600;
}
</style>
