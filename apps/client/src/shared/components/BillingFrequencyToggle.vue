<template>
  <!-- One switch: a click anywhere on it picks the other option -->
  <button
    type="button"
    role="switch"
    class="toggle"
    aria-label="Yearly billing, save 20%"
    :aria-checked="modelValue === 'yearly'"
    @click="
      $emit(
        'update:modelValue',
        modelValue === 'monthly' ? 'yearly' : 'monthly',
      )
    "
  >
    <span
      class="thumb"
      :class="{ yearly: modelValue === 'yearly' }"
    />

    <span
      class="option"
      :class="{ active: modelValue === 'monthly' }"
      >Monthly</span
    >

    <span
      class="option"
      :class="{ active: modelValue === 'yearly' }"
    >
      Yearly

      <span class="save">Save 20%</span>
    </span>
  </button>
</template>

<script setup lang="ts">
defineProps<{
  modelValue: 'monthly' | 'yearly';
}>();

defineEmits(['update:modelValue']);
</script>

<style scoped>
/* Both options are as wide as the wider one */
.toggle {
  --padding: 3px;

  position: relative;
  /* Room for the balloon above Yearly */
  margin-top: 26px;
  display: inline-grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  padding: var(--padding);
  border: 0;
  border-radius: var(--radius-surface);
  background: var(--secondary);
  cursor: pointer;
}

/* The highlight, as wide as one option, slides under the picked one */
.thumb {
  position: absolute;
  top: var(--padding);
  bottom: var(--padding);
  left: var(--padding);
  width: calc(50% - var(--padding));
  border-radius: var(--radius);
  background: var(--background);
  outline: 1px solid var(--border);
  transition: transform 0.2s;
}
.thumb.yearly {
  transform: translateX(100%);
}

.option {
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  height: 32px;
  min-width: 110px;
  padding: 0 14px;
  color: var(--muted-foreground);
  font-size: var(--text-sm);
  font-weight: 500;
  transition: color 0.2s;
}
.option.active {
  color: var(--foreground);
}

@media (prefers-reduced-motion: reduce) {
  .thumb,
  .option {
    transition: none;
  }
}

.save {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 9px);
  transform: translateX(-50%);
  padding: 1px 8px;
  border-radius: var(--radius-small);
  background: var(--primary);
  color: var(--primary-foreground);
  font-size: var(--text-xs);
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
