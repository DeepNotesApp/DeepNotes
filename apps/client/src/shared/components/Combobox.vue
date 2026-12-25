<template>
  <TextField
    ref="field"
    dense
    :label="label"
    :disable="disable"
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
          <button
            type="button"
            class="grid size-8 cursor-pointer place-items-center rounded-md border-0 bg-transparent p-0 text-muted-foreground hover:text-foreground"
            :aria-label="`Suggestions: ${label}`"
            :disabled="disable"
          >
            <AppIcon name="mdi-chevron-down" />
          </button>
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
import AppIcon from 'src/shared/components/AppIcon.vue';
import ListItem from 'src/shared/components/list/ListItem.vue';
import TextField from 'src/shared/components/TextField.vue';
import { Menu } from 'src/shared/ui/menu';
import { ref } from 'vue';

// A field that takes any text, with a list of usual values beside it. The list
// is not a completion: Enter must never put a suggestion in place of what was
// typed (a link, a width).
defineProps<{
  modelValue: string | null | undefined;
  label: string;
  options: readonly T[];
  disable?: boolean;
}>();

defineEmits<{ 'update:modelValue': [value: string] }>();

const field = ref<InstanceType<typeof TextField>>();

defineExpose({ focus: () => field.value?.focus() });
</script>
