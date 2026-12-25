<template>
  <TextField
    ref="field"
    :label="label"
    :disabled="disabled"
    :model-value="modelValue"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <template
      v-if="options.length > 0"
      #append
    >
      <Menu
        align="end"
        class="max-w-[min(95vw,24rem)] min-w-40"
      >
        <template #trigger>
          <IconButton
            icon="mdi-chevron-down"
            :aria-label="`Suggestions: ${label}`"
            :disabled="disabled"
            class="text-muted-foreground hover:text-foreground"
          />
        </template>

        <ListItem
          v-for="option in options"
          :key="option.value"
          clickable
          :active="option.value === modelValue"
          @click="$emit('update:modelValue', option.value)"
        >
          <slot
            name="item"
            :option="option"
          >
            {{ option.value }}
          </slot>
        </ListItem>
      </Menu>
    </template>
  </TextField>
</template>

<script setup lang="ts" generic="T extends { value: string }">
import IconButton from 'src/shared/ui/button/IconButton.vue';
import ListItem from 'src/shared/ui/list/ListItem.vue';
import { Menu } from 'src/shared/ui/menu';
import { ref } from 'vue';

import TextField from './TextField.vue';

// A field that takes any text, with a list of usual values beside it. The list
// is not a completion: Enter must never put a suggestion in place of what was
// typed (a link, a width).
defineProps<{
  modelValue: string | null | undefined;
  label: string;
  options: readonly T[];
  disabled?: boolean;
}>();

defineEmits<{ 'update:modelValue': [value: string] }>();

const field = ref<InstanceType<typeof TextField>>();

defineExpose({ focus: () => field.value?.focus() });
</script>
