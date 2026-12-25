<template>
  <Field
    :id="id"
    :label="label"
    :hint="hint"
    :help="help"
    :error="error"
  >
    <SelectRoot
      :model-value="modelValue ?? undefined"
      :disabled="disabled"
      @update:model-value="$emit('update:modelValue', $event as T)"
    >
      <SelectTrigger
        :id="id"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describedBy"
        :class="
          cn(
            fieldClasses,
            'flex h-(--control) cursor-pointer items-center gap-2 text-left',
          )
        "
      >
        <span
          class="min-w-0 flex-1 truncate"
          :class="{ 'text-muted-foreground': selected == null }"
        >
          {{ selected?.label ?? placeholder }}
        </span>

        <AppIcon
          name="mdi-chevron-down"
          class="flex-none text-muted-foreground"
        />
      </SelectTrigger>

      <SelectPortal>
        <SelectContent
          data-density="compact"
          position="popper"
          :side-offset="4"
          :collision-padding="8"
          @close-auto-focus="$emit('closeAutoFocus', $event)"
          :class="
            cn(
              floatingClasses,
              'max-h-(--reka-select-content-available-height) max-w-[min(95vw,24rem)] min-w-(--reka-select-trigger-width)',
            )
          "
        >
          <SelectViewport>
            <SelectItem
              v-for="option in options"
              :key="String(option.value)"
              :value="option.value"
              :text-value="option.label"
              class="flex min-h-(--control) cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-sm outline-none select-none data-highlighted:bg-hover"
            >
              <div class="min-w-0 flex-1">
                <SelectItemText>{{ option.label }}</SelectItemText>

                <div
                  v-if="option.description"
                  class="text-xs text-muted-foreground"
                >
                  {{ option.description }}
                </div>
              </div>

              <!-- The room is kept, so that the texts line up -->
              <span class="w-4 flex-none">
                <SelectItemIndicator>
                  <AppIcon
                    name="mdi-check"
                    size="16px"
                  />
                </SelectItemIndicator>
              </span>
            </SelectItem>
          </SelectViewport>
        </SelectContent>
      </SelectPortal>
    </SelectRoot>
  </Field>
</template>

<script setup lang="ts" generic="T extends string | number">
import {
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectPortal,
  SelectRoot,
  SelectTrigger,
  SelectViewport,
} from 'reka-ui';
import AppIcon from 'src/shared/components/AppIcon.vue';
import { floatingClasses } from 'src/shared/ui/menu/surface';
import { cn } from 'src/shared/ui/utils';
import { computed } from 'vue';

import { fieldClasses } from './classes';
import type { FieldProps } from './field';
import { useField } from './field';
import Field from './Field.vue';

const props = withDefaults(
  defineProps<
    FieldProps & {
      modelValue: T | null | undefined;
      options: readonly { value: T; label: string; description?: string }[];
      id?: string;
      /** What it says while nothing is chosen */
      placeholder?: string;
      disabled?: boolean;
    }
  >(),
  { placeholder: '' },
);

defineEmits<{
  'update:modelValue': [value: T];
  /** It gets the focus back, unless this is prevented */
  closeAutoFocus: [event: Event];
}>();

const { id, describedBy } = useField(props);

const selected = computed(() =>
  props.options.find((option) => option.value === props.modelValue),
);
</script>
