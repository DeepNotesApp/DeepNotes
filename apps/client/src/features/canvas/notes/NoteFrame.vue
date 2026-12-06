<template>
  <div
    class="note-frame"
    ref="frameElem"
    :style="{
      'min-width': note.style.widthMin,
      width: note.style.widthFinal,

      transform:
        note.react.floating && !note.react.resizing?.active
          ? `translate(` +
            `${-note.react.collab.anchor.x * 100}%, ${
              -note.react.collab.anchor.y * 100
            }%)`
          : undefined,
    }"
  >
    <slot></slot>
  </div>
</template>

<script setup lang="ts">
import { Vec2 } from '@stdlib/misc';
import type { PageNote } from 'src/features/canvas/notes/note';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { useResizeObserver } from 'src/shared/utils/misc';
import { nextTick, ref } from 'vue';

const emit = defineEmits(['resize']);

const note = injectStrict<PageNote>('note');

const frameElem = ref<Element>();

useResizeObserver(
  () => frameElem.value,
  async (entry: ResizeObserverEntry) => {
    if (entry.contentRect.width === 0 || entry.contentRect.height === 0) {
      return;
    }

    note.reportSize(
      new Vec2(entry.contentRect.width, entry.contentRect.height),
    );

    emit('resize');

    await nextTick();

    if (note.react.container.visible) {
      const originWorldPos = note.getOriginWorldPos();

      if (originWorldPos == null) {
        return;
      }

      const worldRect = note.getWorldRect('note-frame');

      if (worldRect == null) {
        return;
      }

      note.reportContainerOrigin(originWorldPos.sub(worldRect.topLeft));
    }
  },
);
</script>

<style scoped lang="scss">
.note-frame {
  position: relative; /* relative is needed for the zones and handles */
}
</style>
