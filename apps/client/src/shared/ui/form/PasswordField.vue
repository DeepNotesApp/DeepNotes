<template>
  <div class="grid gap-2">
    <TextField
      ref="field"
      v-bind="$attrs"
      :type="visible ? 'text' : 'password'"
      :model-value="modelValue"
      :autocomplete="autocomplete"
      autocapitalize="off"
      autocorrect="off"
      spellcheck="false"
      @update:model-value="$emit('update:modelValue', $event)"
    >
      <template #append>
        <IconButton
          :icon="visible ? 'visibility_off' : 'visibility'"
          :aria-label="visible ? 'Hide password' : 'Show password'"
          :aria-pressed="visible"
          class="text-muted-foreground hover:text-foreground"
          @click="visible = !visible"
        />
      </template>
    </TextField>

    <PasswordStrength
      v-if="strength"
      :password="modelValue"
    />
  </div>
</template>

<script setup lang="ts">
import IconButton from 'src/shared/ui/button/IconButton.vue';
import { ref } from 'vue';

import PasswordStrength from './PasswordStrength.vue';
import TextField from './TextField.vue';

// `label`, `error` and the rest are TextField's
defineOptions({ inheritAttrs: false });

defineProps<{
  modelValue: string;
  autocomplete: 'current-password' | 'new-password';
  /** Says how strong it is, for one that is being chosen */
  strength?: boolean;
}>();

defineEmits<{ 'update:modelValue': [value: string] }>();

const visible = ref(false);
const field = ref<InstanceType<typeof TextField>>();

defineExpose({ focus: () => field.value?.focus() });
</script>
