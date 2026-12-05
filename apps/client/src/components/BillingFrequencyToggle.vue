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
  /* Room for the balloon above Yearly */
  margin-top: 26px;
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
  position: relative;
  height: 32px;
  min-width: 110px;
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
  position: absolute;
  left: 50%;
  bottom: calc(100% + 9px);
  transform: translateX(-50%);
  padding: 1px 8px;
  border-radius: 4px;
  background: var(--primary);
  color: var(--primary-foreground);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  pointer-events: none;
}
/* Arrow pointing down at Yearly */
.save::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 100%;
  transform: translateX(-50%);
  border: 5px solid transparent;
  border-top-color: var(--primary);
}
</style>
