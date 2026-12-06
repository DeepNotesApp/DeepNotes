<template>
  <a
    :href="note.react.selected ? undefined : note.react.link.url || undefined"
    :style="{ cursor: note.style.cursor }"
    tabindex="-1"
    target="_blank"
    rel="noopener noreferrer"
    draggable="false"
  >
    <div
      class="note-content"
      :style="{
        'background-color': note.style.color,
        color: 'var(--note-fg)',

        'border-color': note.react.selected ? 'var(--primary)' : undefined,
      }"
      @touchstart="onTouchStart"
      @pointerdown.left.stop="onLeftPointerDown"
    >
      <slot></slot>
    </div>
  </a>
</template>

<script setup lang="ts">
import {
  hasScrollbar,
  isMouseOverScrollbar,
  isTouchOverScrollbar,
} from '@stdlib/misc';
import type { PageNote } from 'src/features/canvas/notes/note';
import type { Page } from 'src/features/canvas/page';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { isCtrlDown } from 'src/shared/utils/misc';
import { touchModifiers } from 'src/shared/utils/touch-modifiers';

const page = injectStrict<Page>('page');
const note = injectStrict<PageNote>('note');

function onTouchStart(event: TouchEvent) {
  const possiblyScrolling = hasScrollbar(event.target as HTMLElement);

  if (
    getComputedStyle(event.target as Element).touchAction !== 'none' &&
    (!possiblyScrolling ||
      (possiblyScrolling && !isTouchOverScrollbar(event, page.camera.zoom)))
  ) {
    event.preventDefault();
  }
}

function onLeftPointerDown(event: PointerEvent) {
  if (isMouseOverScrollbar(event) || note.react.editing) {
    return;
  }

  if (
    ((event.target instanceof HTMLElement && event.target.nodeName === 'A') ||
      note.react.link.url) &&
    !event.altKey &&
    !event.shiftKey &&
    !touchModifiers.alt &&
    !note.react.selected
  ) {
    return;
  }

  page.editing.stop();

  page.clickSelection.perform(note, event);

  if (note.react.selected || isCtrlDown(event)) {
    page.dragging.start({ note, event });
  }
}
</script>

<style scoped lang="scss">
.note-content {
  border-radius: 7px;

  border: 1px solid color-mix(in srgb, var(--foreground) 30%, transparent);

  height: 100%;
}

.note-outer-border {
  position: absolute;

  top: -1px;
  right: -1px;
  bottom: -1px;
  left: -1px;

  border-radius: 8px;
  border: 1px solid var(--primary);
  pointer-events: none;
}
</style>
