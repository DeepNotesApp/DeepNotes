<template>
  <q-input
    :type="showPassword ? 'text' : 'password'"
    filled
    :model-value="modelValue"
    :autocomplete="autocomplete"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <template #append>
      <AppIcon
        :name="showPassword ? 'visibility' : 'visibility_off'"
        class="cursor-pointer"
        @click="showPassword = !showPassword"
      />
    </template>

    <slot></slot>
  </q-input>
</template>

<script lang="ts">
import type { QInputProps } from 'quasar';

export interface PasswordFieldProps extends /* @vue-ignore */ QInputProps {
  modelValue: string;
  autocomplete: 'current-password' | 'new-password';
}
</script>

<script setup lang="ts">
import AppIcon from 'src/shared/components/AppIcon.vue';
import { ref } from 'vue';
defineProps<PasswordFieldProps>();

const showPassword = ref(false);
</script>
