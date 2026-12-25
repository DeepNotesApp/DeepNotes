<template>
  <Field
    :id="id"
    :label="label"
    :hint="hint"
    :help="help"
    :error="error"
    :class="$attrs.class"
    :style="$attrs.style as StyleValue"
  >
    <div class="relative">
      <input
        :id="id"
        ref="inputRef"
        v-bind="inputAttrs"
        :type="type"
        :value="text"
        :readonly="readonly"
        :disabled="disabled"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describedBy"
        :class="
          cn(
            fieldClasses,
            'h-(--control)',
            ($slots.append || copyable) && 'pr-10',
            inputClass,
          )
        "
        @input="onInput"
      />

      <div
        v-if="$slots.append || copyable"
        class="absolute inset-y-0 right-0 flex w-(--control) items-center justify-center"
      >
        <slot name="append">
          <CopyButton :text="text" />
        </slot>
      </div>
    </div>
  </Field>
</template>

<script setup lang="ts">
import CopyButton from 'src/shared/ui/button/CopyButton.vue';
import { cn } from 'src/shared/ui/utils';
import { computed, ref, type StyleValue, useAttrs, watch } from 'vue';

import { fieldClasses } from './classes';
import type { FieldProps } from './field';
import { useField } from './field';
import Field from './Field.vue';

// One line of text. What is not a prop goes to the <input>, except `class` and
// `style`, which are for the whole field.
defineOptions({ inheritAttrs: false });

type Value = string | number | null | undefined;

const props = withDefaults(
  defineProps<
    FieldProps & {
      modelValue: Value;
      id?: string;
      type?: string;
      disabled?: boolean;
      readonly?: boolean;
      /** With a button that copies the text */
      copyable?: boolean;
      /** More classes for the <input> itself */
      inputClass?: string;
    }
  >(),
  { type: 'text' },
);

const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

const attrs = useAttrs();
const inputAttrs = computed(() => {
  const { class: _class, style: _style, ...rest } = attrs;

  return rest;
});

const { id, describedBy } = useField(props);
const inputRef = ref<HTMLInputElement>();

const toText = (value: Value) => (value == null ? '' : String(value));

// What is typed stays as it is while the value it stands for does not change:
// a number field may hold "1." on the way to "1.5"
const text = ref(toText(props.modelValue));

watch(
  () => props.modelValue,
  (value) => {
    text.value = toText(value);
  },
);

function onInput(event: Event) {
  text.value = (event.target as HTMLInputElement).value;

  emit('update:modelValue', text.value);
}

defineExpose({ focus: () => inputRef.value?.focus() });
</script>

<style scoped>
/* The arrows of a number field take the room of its digits */
input::-webkit-outer-spin-button,
input::-webkit-inner-spin-button {
  margin: 0;
  appearance: none;
}
input[type='number'] {
  appearance: textfield;
}
</style>
