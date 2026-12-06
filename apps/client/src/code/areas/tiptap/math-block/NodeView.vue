<template>
  <NodeViewWrapper>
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

    <q-menu
      v-model="showFormulaEditor"
      anchor="bottom middle"
      self="top middle"
      :offset="[0, 8]"
      :transition-duration="200"
    >
      <div style="background-color: var(--card); padding: 8px">
        <q-input
          :model-value="node.attrs.input"
          @update:model-value="(value) => updateAttributes({ input: value })"
          type="textarea"
          filled
          dense
          input-style="resize: none"
          autogrow
          autofocus
          placeholder="E = mc^2"
        />
      </div>
    </q-menu>
  </NodeViewWrapper>
</template>

<script setup lang="ts">
import type { NodeViewProps } from '@tiptap/vue-3';
import { NodeViewWrapper } from '@tiptap/vue-3';
import katex from 'katex';
import { computed, ref, watch } from 'vue';

// eslint-disable-next-line @typescript-eslint/no-empty-interface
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

  return katex.renderToString(props.node.attrs.input, {
    throwOnError: false,
    strict: false,
    displayMode: true,
    output: 'html',
  });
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
