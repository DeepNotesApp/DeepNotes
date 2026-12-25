<template>
  <div
    class="grid gap-0.5"
    :class="{ 'opacity-50': disabled }"
  >
    <label
      class="flex items-start gap-2 text-sm select-none"
      :class="!disabled && 'cursor-pointer'"
    >
      <input
        :id="id"
        type="checkbox"
        class="mt-0.5"
        :class="{ 'opacity-100!': disabled }"
        :checked="!!modelValue"
        :indeterminate.prop="indeterminate"
        :disabled="disabled"
        :aria-describedby="hint ? `${id}-hint` : undefined"
        @change="onChange"
      />
      <span
        v-if="label || $slots.default"
        class="min-w-0"
        ><slot>{{ label }}</slot></span
      >
    </label>

    <div
      v-if="hint"
      :id="`${id}-hint`"
      class="pl-6 text-sm text-muted-foreground compact:text-xs"
    >
      {{ hint }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { useId } from 'vue';

// Something that is or is not so, among others or before a form is sent. For one
// setting that takes effect at once, use `Switch`. Its look is in css/base.css.
const generated = useId();

const props = withDefaults(
  defineProps<{
    modelValue: boolean | null | undefined;
    id?: string;
    /** Or the slot, for a label with links in it */
    label?: string;
    hint?: string;
    disabled?: boolean;
    /** Neither: some of what it stands for is */
    indeterminate?: boolean;
  }>(),
  { id: undefined },
);

const id = props.id ?? generated;

const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>();

function onChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const value = input.checked;

  // It shows the value it is given: whoever owns it may refuse the change
  input.checked = !!props.modelValue;

  emit('update:modelValue', value);
}
</script>
