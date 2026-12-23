<template>
  <div
    class="arrow-label-anchor"
    :style="{
      left: `${arrow.react.centerPos.x}px`,
      top: `${arrow.react.centerPos.y}px`,
      cursor: arrow.react.editing || page.readOnly ? 'auto' : 'grab',
      'pointer-events': page.dragging.active ? 'none' : undefined,
    }"
  >
    <div
      v-if="!empty"
      class="arrow-label-background"
    ></div>

    <TextEditor
      v-if="arrow.react.valid"
      :editor="editor"
      :class="{ editing: arrow.react.editing }"
      @pointerdown.left.stop="onLeftPointerDown"
      @click.left="onLeftClick"
    />
  </div>
</template>

<script setup lang="ts">
import { Y } from '@syncedstore/core';
import type { Editor } from '@tiptap/vue-3';
import { appRuntime } from 'src/core/app-runtime-state';
import type { PageArrow } from 'src/features/canvas/arrows/arrow';
import { roundTimeToMinutes } from 'src/features/canvas/notes/date';
import type { Page } from 'src/features/canvas/page';
import TextEditor from 'src/features/text-editor/TextEditor.vue';
import { isTiptapEditorEmpty } from 'src/features/text-editor/utils';
import { createDoubleClickChecker } from 'src/shared/utils/double-click';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { mainLogger } from 'src/shared/utils/logger';
import { computed } from 'vue';

const props = defineProps<{
  arrow: PageArrow;
}>();

const page = injectStrict<Page>('page');

const editor = appRuntime.tiptap().useEditor({
  content:
    props.arrow.react.collab.label instanceof Y.XmlFragment
      ? undefined
      : props.arrow.react.collab.label,

  editable: false,

  extensions: [
    ...appRuntime.tiptap().extensions(),

    ...(props.arrow.react.collab.label instanceof Y.XmlFragment
      ? [
          appRuntime.tiptap().Collaboration.configure({
            fragment: props.arrow.react.collab.label,
          }),
          appRuntime.tiptap().CollaborationCursor.configure({
            provider: page.collab.websocket,
          }),
        ]
      : []),
  ],

  onBeforeCreate({ editor }) {
    props.arrow.reportEditor(editor as Editor);
  },
  onCreate() {
    mainLogger.info(`Arrow Editor loaded (${props.arrow.id})`);
  },
  onDestroy() {
    props.arrow.reportEditor(null);
  },

  onUpdate({ editor, transaction }) {
    if (editor.isEditable && transaction.docChanged) {
      const date = roundTimeToMinutes(Date.now());

      if (date !== page.collab.store.arrows[props.arrow.id]?.editedAt) {
        page.collab.store.arrows[props.arrow.id].editedAt = date;
      }
    }
  },
});

const empty = computed(
  () => editor.value == null || isTiptapEditorEmpty(editor.value),
);

function onLeftPointerDown(event: PointerEvent) {
  if (!editor.value?.isEditable) {
    page.editing.stop();

    page.arrowGrabbing.grab(props.arrow, event);
  }
}

const checkDoubleClick = createDoubleClickChecker();

async function onLeftClick(event: MouseEvent) {
  if (checkDoubleClick(event)) {
    await page.editing.start(props.arrow);
  }
}
</script>

<style scoped lang="scss">
.arrow-label-anchor {
  position: absolute;

  transform: translate(-50%, -50%);
}

.arrow-label-background {
  position: absolute;

  top: 8px;
  bottom: 8px;
  left: 3px;
  right: 3px;

  border-radius: 5px;

  background-color: var(--canvas);
}

.text-editor {
  :deep() {
    .ProseMirror {
      padding: 9px;

      text-align: left;
    }
  }

  &.editing :deep() {
    * {
      user-select: auto;
    }
  }
}
</style>
