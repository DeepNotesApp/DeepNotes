<template>
  <label
    class="inline-flex items-center gap-2 leading-snug select-none"
    :class="disable ? 'opacity-60' : 'cursor-pointer'"
  >
    <input
      type="checkbox"
      class="m-0 size-4 flex-none cursor-[inherit] accent-primary"
      :checked="!!modelValue"
      :disabled="disable"
      @change="onChange"
    />

    <span v-if="label">{{ label }}</span>
  </label>
</template>

<script setup lang="ts">
const props = defineProps<{
  modelValue: boolean | null | undefined;
  label?: string;
  disable?: boolean;
}>();

const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>();

function onChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const value = input.checked;

  // It shows the value it is given: whoever owns it may refuse the change
  input.checked = !!props.modelValue;

  emit('update:modelValue', value);
}
</script>
