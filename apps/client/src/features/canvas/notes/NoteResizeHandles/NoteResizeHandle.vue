<template>
  <div
    v-if="
      note.react.collab.resizable &&
      !note.page.readOnly &&
      note.react.selected &&
      !note.react.dragging
    "
    class="note-resize-handle"
    :style="{
      left: props.side.includes('w')
        ? '0%'
        : props.side.includes('e')
        ? '100%'
        : '50%',
      top: props.side.includes('n')
        ? '0%'
        : props.side.includes('s')
        ? '100%'
        : '50%',

      cursor: `${side}-resize`,

      transform: `translate(-50%, -50%) scale(${page.camera.handleScale})`,
    }"
    @pointerdown.left.stop="onLeftPointerDown"
    @click.left="onLeftClick"
  ></div>
</template>

<script setup lang="ts">
import type {
  NoteSection,
  NoteSide,
  PageNote,
} from 'src/features/canvas/notes/note';
import type { Page } from 'src/features/canvas/page';
import { createDoubleClickChecker } from 'src/shared/utils/double-click';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { computed } from 'vue';

const props = defineProps<{
  side: NoteSide;
  section?: NoteSection;
}>();

const page = injectStrict<Page>('page');
const note = injectStrict<PageNote>('note');

const section = computed(
  () =>
    props.section ??
    (props.side.includes('n')
      ? note.react.topSection
      : props.side.includes('s')
      ? note.react.bottomSection
      : undefined),
);

async function onLeftPointerDown(event: PointerEvent) {
  await page.resizing.start(event, note, props.side, section.value);
}

const checkDoubleClick = createDoubleClickChecker();

async function onLeftClick(event: MouseEvent) {
  if (checkDoubleClick(event) && section.value != null) {
    page.resizing.fitContent(props.side, section.value);
  }
}
</script>

<style scoped>
.note-resize-handle {
  position: absolute;

  border-radius: 999px;
  width: 10px;
  height: 10px;

  background-color: var(--primary);
  pointer-events: auto;
  z-index: 2147483647;
}
</style>

<style>
.hide-ui .note-resize-handle {
  display: none;
}
</style>
