<template>
  <PasswordField
    v-bind="$attrs"
    :model-value="modelValue"
    :autocomplete="autocomplete"
    @update:model-value="$emit('update:modelValue', String($event ?? ''))"
  >
  </PasswordField>

  <PasswordStrength
    :password="modelValue"
    style="margin-top: 8px"
  />
</template>

<script setup lang="ts">
import PasswordField from 'src/shared/components/PasswordField.vue';
import PasswordStrength from 'src/shared/components/PasswordStrength.vue';

import type { PasswordFieldProps } from './PasswordField.vue';

defineOptions({ inheritAttrs: false });

interface Props extends /* @vue-ignore */ PasswordFieldProps {
  modelValue: string;
  autocomplete: 'current-password' | 'new-password';
}

defineProps<Props>();

defineEmits<{ 'update:modelValue': [value: string] }>();
</script>
