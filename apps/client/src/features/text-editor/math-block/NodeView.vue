<template>
  <NodeViewWrapper>
    <Menu
      v-model:open="showFormulaEditor"
      align="center"
      :offset="8"
    >
      <template #trigger>
        <div
          class="math-block"
          contentEditable="false"
          draggable="true"
          data-drag-handle
          v-html="renderedFormula"
          :class="{
            selected: editor.isEditable && selected,
          }"
        ></div>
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

  return renderMath(props.node.attrs.input, true);
});
</script>

<style scoped>
.math-block {
  border-radius: 4px;

  padding: 1px 12px;

  text-align: center;
  font-style: italic;
  font-size: 16px;

  transition: background-color 0.1s ease-in-out;
}

.math-block,
.math-block :deep(*) {
  user-select: none !important;
}
</style>

<style>
.text-editor.editing .math-block:hover {
  cursor: pointer;

  background-color: color-mix(in srgb, var(--foreground) 10%, transparent);
}
.text-editor.editing .math-block.selected {
  background-color: color-mix(in srgb, var(--primary) 20%, transparent);
}
</style>
