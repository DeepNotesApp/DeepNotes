<template>
  <Field
    :id="id"
    :label="label"
    :hint="hint"
    :help="help"
    :error="error"
  >
    <input
      :id="id"
      type="file"
      :accept="accept"
      :disabled="disabled"
      :aria-describedby="describedBy"
      :class="
        cn(
          fieldClasses,
          'flex h-(--control) cursor-pointer items-center py-[calc((var(--control)-1.25rem)/2-1px)] file:mr-3 file:cursor-[inherit] file:border-0 file:bg-transparent file:p-0 file:font-sans file:font-medium file:text-link',
        )
      "
      @change="onChange"
    />
  </Field>
</template>

<script setup lang="ts">
import { cn } from 'src/shared/ui/utils';

import { fieldClasses } from './classes';
import type { FieldProps } from './field';
import { useField } from './field';
import Field from './Field.vue';

// One file from the device
const props = defineProps<
  FieldProps & { id?: string; accept?: string; disabled?: boolean }
>();

const emit = defineEmits<{ change: [file: File | undefined] }>();

const { id, describedBy } = useField(props);

function onChange(event: Event) {
  emit('change', (event.target as HTMLInputElement).files?.[0]);
}
</script>
