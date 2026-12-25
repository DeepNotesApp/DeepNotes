<template>
  <div class="grid min-w-0 gap-1">
    <label
      v-if="label"
      :for="id"
      class="text-xs/normal text-muted-foreground"
    >
      {{ label }}
    </label>

    <SelectRoot
      :model-value="modelValue ?? undefined"
      :disabled="disable"
      @update:model-value="$emit('update:modelValue', $event as T)"
    >
      <SelectTrigger
        :id="id"
        :class="
          cn(
            fieldClasses,
            'flex cursor-pointer items-center gap-2 px-2.5 text-left',
            dense ? 'h-9 text-sm' : 'h-11 text-sm',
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
              class="relative min-h-8 cursor-pointer rounded-md px-2 py-1.5 text-sm/normal outline-none select-none data-highlighted:bg-hover data-[state=checked]:bg-hover-strong"
            >
              <SelectItemText>{{ option.label }}</SelectItemText>

              <div
                v-if="option.description"
                class="text-xs text-muted-foreground"
              >
                {{ option.description }}
              </div>
            </SelectItem>
          </SelectViewport>
        </SelectContent>
      </SelectPortal>
    </SelectRoot>
  </div>
</template>

<script setup lang="ts" generic="T extends string | number">
import {
  SelectContent,
  SelectItem,
  SelectItemText,
  SelectPortal,
  SelectRoot,
  SelectTrigger,
  SelectViewport,
} from 'reka-ui';
import AppIcon from 'src/shared/components/AppIcon.vue';
import { fieldClasses } from 'src/shared/ui/input/classes';
import { floatingClasses } from 'src/shared/ui/menu/surface';
import { cn } from 'src/shared/ui/utils';
import { computed, useId } from 'vue';

const props = withDefaults(
  defineProps<{
    modelValue: T | null | undefined;
    options: readonly { value: T; label: string; description?: string }[];
    label?: string;
    /** What it says while nothing is chosen */
    placeholder?: string;
    dense?: boolean;
    disable?: boolean;
  }>(),
  { placeholder: '' },
);

defineEmits<{
  'update:modelValue': [value: T];
  /** It gets the focus back, unless this is prevented */
  closeAutoFocus: [event: Event];
}>();

const id = useId();

const selected = computed(() =>
  props.options.find((option) => option.value === props.modelValue),
);
</script>
