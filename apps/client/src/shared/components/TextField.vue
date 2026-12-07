<template>
  <q-input
    filled
    :input-style="{ color: readonly ? 'var(--muted-foreground)' : undefined }"
    :readonly="readonly"
    :model-value="modelValue"
    @update:model-value="$emit('update:model-value', $event)"
  >
    <template
      v-if="copyBtn"
      #append
    >
      <CopyBtn :text="String(modelValue)" />
    </template>
  </q-input>
</template>

<script setup lang="ts">
import type { QInputProps } from 'quasar';
import CopyBtn from 'src/shared/components/CopyBtn.vue';

interface Props extends /* @vue-ignore */ QInputProps {
  modelValue: QInputProps['modelValue'];
  copyBtn?: boolean;
  readonly?: boolean;
}

defineProps<Props>();

// What QInput emits: text, or a number for `type="number"`, or `null` when cleared
defineEmits<{
  'update:model-value': [value: string | number | null];
}>();
</script>

<style scoped lang="scss">
.q-input :deep() {
  /* Chrome, Safari, Edge, Opera */
  input::-webkit-outer-spin-button,
  input::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  /* Firefox */
  input[type='number'] {
    -moz-appearance: textfield;
  }
}
</style>
