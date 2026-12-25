<template>
  <PasswordField
    v-bind="$attrs"
    :model-value="modelValue"
    :autocomplete="autocomplete"
    @update:model-value="$emit('update:modelValue', $event)"
  />

  <PasswordStrength
    :password="modelValue"
    style="margin-top: 8px"
  />
</template>

<script setup lang="ts">
import PasswordField from 'src/shared/components/PasswordField.vue';
import PasswordStrength from 'src/shared/components/PasswordStrength.vue';

defineOptions({ inheritAttrs: false });

defineProps<{
  modelValue: string;
  autocomplete: 'current-password' | 'new-password';
}>();

defineEmits<{ 'update:modelValue': [value: string] }>();
</script>
