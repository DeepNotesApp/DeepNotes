<template>
  <TextEditor
    ref="editorElem"
    :editor="editor"
    :class="{
      'padding-fix': paddingFix,

      'no-text-wrap': !note.react.collab[props.section].wrap,

      overflow: overflow,

      editing: note.react.editing,

      'hide-ui': hideUI,
    }"
  />
</template>

<script setup lang="ts">
import { Y } from '@syncedstore/core';
import type { Editor } from '@tiptap/vue-3';
import type { Node } from 'prosemirror-model';
import type { EditorView } from 'prosemirror-view';
import { appRuntime } from 'src/core/app-runtime-state';
import { roundTimeToMinutes } from 'src/features/canvas/notes/date';
import type { NoteTextSection, PageNote } from 'src/features/canvas/notes/note';
import type { Page } from 'src/features/canvas/page';
import TextEditor from 'src/features/text-editor/TextEditor.vue';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { mainLogger } from 'src/shared/utils/logger';
import { useResizeObserver } from 'src/shared/utils/misc';
import type { ComponentPublicInstance } from 'vue';
import { computed, nextTick, ref } from 'vue';

const props = defineProps<{
  section: NoteTextSection;
}>();

const page = injectStrict<Page>('page');
const note = injectStrict<PageNote>('note');

// Collapsed padding fix

const paddingFix = computed(
  () =>
    note.react.collab.collapsing.enabled &&
    props.section === note.react.topSection,
);

const value = note.react.collab[props.section].value;

function handleClick(
  editorView: EditorView,
  pos: number,
  node: Node,
  nodePos: number,
  event: MouseEvent,
) {
  if (
    node.type.name == 'taskItem' &&
    event.target instanceof Element &&
    event.target.matches('input[type="checkbox"]')
  ) {
    editorView.dispatch(
      editorView.state.tr.setNodeMarkup(nodePos, null, {
        checked: !node.attrs.checked,
      }),
    );

    return true;
  }
}

const editor = appRuntime.tiptap().useEditor({
  content: value instanceof Y.XmlFragment ? undefined : value,

  editable: false,

  editorProps: {
    handleClickOn: handleClick,
    handleDoubleClickOn: handleClick,
    handleTripleClickOn: handleClick,
  },

  extensions: [
    ...appRuntime.tiptap().extensions(),

    ...(value instanceof Y.XmlFragment
      ? [
          appRuntime.tiptap().Collaboration.configure({
            fragment: value,
          }),
          appRuntime.tiptap().CollaborationCursor.configure({
            provider: page.collab.websocket,
          }),
        ]
      : []),
  ],

  onBeforeCreate({ editor }) {
    note.react[props.section].editor = editor as Editor;
  },
  onCreate({ editor }) {
    mainLogger.info(`Note Editor loaded (${note.id})`);

    editor.setEditable(note.react.editing);
  },
  onDestroy() {
    note.react[props.section].editor = null;
  },

  onUpdate({ editor, transaction }) {
    void updateOverflow();

    if (editor.isEditable && transaction.docChanged) {
      const date = roundTimeToMinutes(Date.now());

      if (date !== page.collab.store.notes[note.id]?.editedAt) {
        page.collab.store.notes[note.id].editedAt = date;
      }
    }
  },

  onFocus() {
    page.editing.focusSection(props.section);
  },
});

// Track overflow

const editorElem = ref<ComponentPublicInstance>();

const overflow = ref(false);

const hideUI = ref(false);

async function updateOverflow() {
  hideUI.value = true;

  await nextTick();

  const elem = editorElem.value?.$el.querySelector('.ProseMirror');

  if (elem == null) {
    return;
  }

  overflow.value =
    elem.scrollWidth > elem.clientWidth ||
    elem.scrollHeight > elem.clientHeight;

  hideUI.value = false;
}

// The editor draws its .ProseMirror element a little after this component is
// mounted, and later when the editor code is still loading: wait for it
// (a few seconds at most) instead of observing something that is not there
async function findProseMirror(): Promise<Element> {
  for (let attempt = 0; attempt < 120; attempt++) {
    await nextTick();

    const elem = editorElem.value?.$el?.querySelector('.ProseMirror');

    if (elem != null) {
      return elem;
    }

    await new Promise((resolve) => requestAnimationFrame(resolve));
  }

  return editorElem.value?.$el;
}

useResizeObserver(findProseMirror, () => updateOverflow());
</script>

<style scoped lang="scss">
$note-padding: 9px;

.text-editor {
  height: 100%;

  :deep() {
    .ProseMirror {
      padding: $note-padding;

      min-width: $note-padding * 2 + 1px;
      width: 100%;

      height: 100%;

      text-align: left;
    }
  }

  &.padding-fix :deep() {
    .ProseMirror {
      padding-right: 0;
    }
  }
  &.no-text-wrap :deep() {
    .ProseMirror {
      white-space: pre;

      pre {
        white-space: pre;
      }
    }
  }

  &.overflow :deep() {
    .ProseMirror {
      overflow: auto;
    }
  }

  &.editing :deep() {
    * {
      user-select: auto;
    }
  }
}
</style>

<style>
.hide-ui .collaboration-cursor__label {
  display: none;
}
</style>
