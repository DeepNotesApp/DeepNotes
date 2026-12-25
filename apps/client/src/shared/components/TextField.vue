<template>
  <div
    class="grid content-start gap-1"
    :class="$attrs.class"
    :style="$attrs.style as StyleValue"
  >
    <label
      v-if="label"
      :for="id"
      class="text-xs/normal text-muted-foreground"
    >
      {{ label }}
    </label>

    <div class="relative">
      <input
        :id="id"
        ref="inputRef"
        v-bind="inputAttrs"
        :type="type"
        :value="text"
        :readonly="readonly"
        :disabled="disable"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="error ? `${id}-error` : undefined"
        :class="
          cn(
            fieldClasses,
            dense ? 'h-9 px-2.5 text-sm' : 'h-11 px-3 text-sm',
            ($slots.append || copyBtn) && 'pr-10',
          )
        "
        @input="onInput"
      />

      <div
        v-if="$slots.append || copyBtn"
        class="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground"
      >
        <slot name="append">
          <CopyBtn :text="text" />
        </slot>
      </div>
    </div>

    <div
      v-if="error"
      :id="`${id}-error`"
      class="text-xs text-destructive"
    >
      {{ error }}
    </div>
  </div>
</template>

<script setup lang="ts">
import CopyBtn from 'src/shared/components/CopyBtn.vue';
import { fieldClasses } from 'src/shared/ui/input/classes';
import { cn } from 'src/shared/ui/utils';
import { computed, ref, type StyleValue, useAttrs, useId, watch } from 'vue';

// One line of text, with its label above. What is not a prop goes to the
// <input>, except `class` and `style`, which are for the whole field.
defineOptions({ inheritAttrs: false });

type Value = string | number | null | undefined;

const props = withDefaults(
  defineProps<{
    modelValue: Value;
    label?: string;
    type?: string;
    /** Lower, for panels and dialogs */
    dense?: boolean;
    disable?: boolean;
    readonly?: boolean;
    copyBtn?: boolean;
    /** What is wrong with it, shown below */
    error?: string;
  }>(),
  { type: 'text' },
);

const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

const attrs = useAttrs();
const inputAttrs = computed(() => {
  const { class: _class, style: _style, ...rest } = attrs;

  return rest;
});

const id = useId();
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
