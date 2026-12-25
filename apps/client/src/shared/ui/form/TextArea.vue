<template>
  <Field
    :id="id"
    :label="label"
    :hint="hint"
    :help="help"
    :error="error"
  >
    <textarea
      :id="id"
      ref="areaRef"
      v-bind="areaAttrs"
      :value="modelValue"
      :maxlength="maxlength"
      :disabled="disabled"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="describedBy"
      :class="
        cn(fieldClasses, 'block resize-none py-2', $attrs.class as string)
      "
      @input="onInput"
    ></textarea>

    <div
      v-if="counter && maxlength != null"
      class="text-right text-xs text-muted-foreground"
    >
      {{ modelValue.length }} / {{ maxlength }}
    </div>
  </Field>
</template>

<script setup lang="ts">
import { cn } from 'src/shared/ui/utils';
import { computed, nextTick, onMounted, ref, useAttrs, watch } from 'vue';

import { fieldClasses } from './classes';
import type { FieldProps } from './field';
import { useField } from './field';
import Field from './Field.vue';

// Several lines of text, as tall as what is written in it (within the
// `min-height` and `max-height` of its class). Attributes go to the <textarea>.
defineOptions({ inheritAttrs: false });

const props = defineProps<
  FieldProps & {
    modelValue: string;
    id?: string;
    maxlength?: number;
    /** Says how much of `maxlength` is used */
    counter?: boolean;
    disabled?: boolean;
  }
>();

const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

const attrs = useAttrs();
const areaAttrs = computed(() => {
  const { class: _class, ...rest } = attrs;

  return rest;
});

const { id, describedBy } = useField(props);
const areaRef = ref<HTMLTextAreaElement>();

function onInput(event: Event) {
  emit('update:modelValue', (event.target as HTMLTextAreaElement).value);
}

function fit() {
  const area = areaRef.value;

  if (area != null) {
    area.style.height = 'auto';
    // The border is not part of the scroll height
    area.style.height = `${area.scrollHeight + 2}px`;
  }
}

onMounted(fit);
watch(
  () => props.modelValue,
  async () => (await nextTick(), fit()),
);

defineExpose({ focus: () => areaRef.value?.focus() });
</script>
