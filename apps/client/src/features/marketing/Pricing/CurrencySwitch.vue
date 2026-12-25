<template>
  <SegmentedControl
    :model-value="modelValue"
    label="Currency"
    :options="OPTIONS"
    @update:model-value="$emit('update:modelValue', $event)"
  />
</template>

<script setup lang="ts">
import { CURRENCIES, type Currency, CURRENCY_SYMBOLS } from '@deeplib/misc';
import SegmentedControl from 'src/shared/ui/form/SegmentedControl.vue';

const OPTIONS = CURRENCIES.map((value) => ({
  value,
  label: value.toUpperCase(),
  text: CURRENCY_SYMBOLS[value],
}));

defineProps<{ modelValue: Currency }>();

defineEmits<{ 'update:modelValue': [value: Currency] }>();
</script>
