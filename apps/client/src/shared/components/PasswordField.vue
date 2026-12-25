<template>
  <TextField
    ref="field"
    :type="visible ? 'text' : 'password'"
    :model-value="modelValue"
    :autocomplete="autocomplete"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <template #append>
      <button
        type="button"
        class="grid size-8 cursor-pointer place-items-center rounded-md border-0 bg-transparent p-0 text-muted-foreground hover:text-foreground"
        :aria-label="visible ? 'Hide password' : 'Show password'"
        :aria-pressed="visible"
        @click="visible = !visible"
      >
        <AppIcon :name="visible ? 'visibility_off' : 'visibility'" />
      </button>
    </template>
  </TextField>
</template>

<script setup lang="ts">
import AppIcon from 'src/shared/components/AppIcon.vue';
import TextField from 'src/shared/components/TextField.vue';
import { ref } from 'vue';

// `label`, `dense` and the rest are TextField's
defineProps<{
  modelValue: string;
  autocomplete: 'current-password' | 'new-password';
}>();

defineEmits<{ 'update:modelValue': [value: string] }>();

const visible = ref(false);
const field = ref<InstanceType<typeof TextField>>();

defineExpose({ focus: () => field.value?.focus() });
</script>
