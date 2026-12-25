<template>
  <Menu>
    <template #trigger>
      <button
        type="button"
        class="color-picker"
        :disabled="disabled"
      >
        <span
          class="swatch"
          :style="{
            'background-color':
              type === 'notes'
                ? `var(--note-${modelValue ?? 'grey'})`
                : colorMap()['ui'][modelValue ?? 'grey'],
          }"
        ></span>

        {{ label }}

        <AppIcon
          name="mdi-chevron-down"
          class="chevron"
        />
      </button>
    </template>

    <div class="palette">
      <ColorPalette
        :type="type"
        orientation="horizontal"
        :split="2"
        @select="$emit('select', $event)"
      />
    </div>
  </Menu>
</template>

<script setup lang="ts">
import AppIcon from 'src/shared/components/AppIcon.vue';
import { Menu } from 'src/shared/ui/menu';
import type { ColorName } from 'src/shared/utils/colors';
import { colorMap } from 'src/shared/utils/colors';

import ColorPalette from './ColorPalette.vue';

// The palette is a lot of color for a side panel: it opens on demand, and the
// panel shows only the current color
withDefaults(
  defineProps<{
    type: 'notes' | 'arrows';
    modelValue?: ColorName;
    label?: string;
    disabled?: boolean;
  }>(),
  { label: 'Color' },
);

defineEmits<{ select: [color: ColorName] }>();
</script>

<style scoped>
.color-picker {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: var(--control);
  padding: 0 var(--control-x);
  border: 1px solid var(--input);
  border-radius: var(--radius);
  background: var(--background);
  color: var(--foreground);
  font-size: var(--text-sm);
  text-align: left;
  cursor: pointer;
}
.color-picker:hover:not(:disabled) {
  background: var(--hover);
}
.color-picker:disabled {
  opacity: 0.5;
  cursor: default;
}

.swatch {
  width: 16px;
  height: 16px;
  border: 1px solid var(--hover-strong);
  border-radius: var(--radius-small);
}

.chevron {
  margin-left: auto;
  color: var(--muted-foreground);
}

.palette {
  width: 192px;
  padding: 4px;
}
</style>
