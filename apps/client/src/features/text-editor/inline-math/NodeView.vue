<template>
  <NodeViewWrapper as="span">
    <Menu
      v-model:open="showFormulaEditor"
      align="center"
      :offset="8"
    >
      <template #trigger>
        <span
          class="inline-math"
          contentEditable="false"
          draggable="true"
          data-drag-handle
          v-html="renderedFormula"
          :class="{
            selected: editor.isEditable && selected,
          }"
        ></span>
      </template>

      <TextArea
        :model-value="node.attrs.input"
        autofocus
        placeholder="E = mc^2"
        aria-label="Formula"
        class="w-60"
        @update:model-value="(value) => updateAttributes({ input: value })"
      />
    </Menu>
  </NodeViewWrapper>
</template>

<script setup lang="ts">
import type { NodeViewProps } from '@tiptap/vue-3';
import { NodeViewWrapper } from '@tiptap/vue-3';
import TextArea from 'src/shared/components/TextArea.vue';
import { Menu } from 'src/shared/ui/menu';
import { computed, ref, watch } from 'vue';

import { renderMath } from '../render-math';

interface Props extends NodeViewProps {}

const props = defineProps<Props>();

const showFormulaEditor = ref(false);

watch(showFormulaEditor, () => {
  if (!props.editor.isEditable) {
    showFormulaEditor.value = false;
  }
});

const renderedFormula = computed(() => {
  if (!props.node.attrs.input) {
    return '[Enter formula]';
  }

  return renderMath(props.node.attrs.input, false);
});
</script>

<style scoped>
.inline-math {
  border-radius: 4px;

  text-align: center;
  font-style: italic;
  font-size: 15px;

  transition: background-color 0.1s ease-in-out;
}

.inline-math,
.inline-math :deep(*) {
  user-select: none !important;
}
</style>

<style>
.text-editor.editing .inline-math:hover {
  cursor: pointer;

  background-color: color-mix(in srgb, var(--foreground) 10%, transparent);
}
.text-editor.editing .inline-math.selected {
  background-color: color-mix(in srgb, var(--primary) 20%, transparent);
}
</style>
