<template>
  <g
    v-if="arrow.react.valid"
    :id="`arrow-${arrow.id}`"
    class="display-arrow"
  >
    <!-- Bodies -->

    <component
      :is="arrow.react.bodyType === 'curve' ? CurveArrow : LineArrow"
      :style="{
        'pointer-events': page.arrowCreation.active ? 'none' : undefined,
      }"
      @pointerdown.left.stop="onLeftPointerDown"
      @pointerup.left="onLeftPointerUp"
      @click.left="onLeftClick"
    ></component>

    <!-- Heads -->

    <OpenHead
      v-if="arrow.react.collab.sourceHead === 'open'"
      :pos="arrow.react.sourceHeadPos"
      :angle="arrow.react.sourceAngle"
    />

    <OpenHead
      v-if="arrow.react.collab.targetHead === 'open'"
      :pos="arrow.react.targetHeadPos"
      :angle="arrow.react.targetAngle"
    />
  </g>
</template>

<script setup lang="ts">
import type { PageArrow } from 'src/features/canvas/arrows/arrow';
import { PageNote } from 'src/features/canvas/notes/note';
import type { Page } from 'src/features/canvas/page';
import { createDoubleClickChecker } from 'src/shared/utils/double-click';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { provide } from 'vue';

import CurveArrow from './Bodies/CurveArrow.vue';
import LineArrow from './Bodies/LineArrow.vue';
import OpenHead from './Heads/OpenHead.vue';

const props = defineProps<{
  arrow: PageArrow;
}>();

const page = injectStrict<Page>('page');

provide('arrow', props.arrow);

function onLeftPointerDown(event: PointerEvent) {
  page.editing.stop();

  page.arrowGrabbing.grab(props.arrow, event);
}

async function onLeftPointerUp(event: PointerEvent) {
  if (
    page.dragging.active &&
    page.selection.elems.length === 1 &&
    page.selection.elems[0].type === 'note'
  ) {
    if (props.arrow.react.region instanceof PageNote) {
      await page.dragging.drop(props.arrow.react.region);
    } else {
      page.dragging.cancel();
    }

    const middleNote = page.selection.elems[0];

    // Dropping a note on its own arrow would loop it back to itself
    if (
      middleNote.id === props.arrow.react.collab.source ||
      middleNote.id === props.arrow.react.collab.target
    ) {
      page.dragging.cancel();

      return;
    }

    const targetNote = props.arrow.react.targetNote;

    props.arrow.retarget(middleNote.id);

    page.arrowCreation.create({
      sourceNote: middleNote,
      targetNote: targetNote,
      anchor: null,
      baseArrow: props.arrow,
      event,
    });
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
.display-arrow :deep() {
  .arrow {
    fill: none;

    stroke-width: 4;
  }

  .arrow-hitbox {
    pointer-events: auto;

    fill: none;
    stroke: black;
    stroke-width: 20;
    stroke-opacity: 0;

    cursor: grab;
  }
}
</style>
