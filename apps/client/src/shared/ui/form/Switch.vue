<template>
  <div
    class="grid gap-0.5"
    :class="cn(disabled && 'opacity-50', $attrs.class as string)"
  >
    <label
      class="flex items-start gap-2 text-sm select-none"
      :class="!disabled && 'cursor-pointer'"
    >
      <span
        v-if="label || $slots.default"
        class="min-w-0 flex-1"
        ><slot>{{ label }}</slot></span
      >
      <input
        v-bind="{ ...$attrs, class: undefined }"
        :id="id"
        type="checkbox"
        role="switch"
        class="mt-px"
        :class="{ 'opacity-100!': disabled }"
        :checked="!!modelValue"
        :disabled="disabled"
        :aria-describedby="hint ? `${id}-hint` : undefined"
        @change="onChange"
      />
    </label>

    <div
      v-if="hint"
      :id="`${id}-hint`"
      class="pr-10 text-sm text-muted-foreground compact:text-xs"
    >
      {{ hint }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { cn } from 'src/shared/ui/utils';
import { useId } from 'vue';

// Turns one thing on or off, at once. Its look is in css/base.css. Without a
// `label` it needs an `aria-label`: attributes go to the <input>, except `class`.
defineOptions({ inheritAttrs: false });

const generated = useId();

const props = withDefaults(
  defineProps<{
    modelValue: boolean | null | undefined;
    id?: string;
    /** Or the slot, for a label with links in it */
    label?: string;
    hint?: string;
    disabled?: boolean;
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
