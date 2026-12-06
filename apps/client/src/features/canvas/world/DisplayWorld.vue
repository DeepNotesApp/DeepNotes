<template>
  <div
    class="display-world"
    :data-page-id="page.id"
    style="position: absolute; top: 0; right: 0; bottom: 0; left: 0"
    @wheel="onWheel"
    @pointerdown.left.capture="onLeftPointerDown"
    @pointerup.left="onLeftPointerUp"
    @pointerdown.middle.prevent="onMiddlePointerDown"
    @auxclick.capture.middle="onMiddleAuxClick"
  >
    <DisplayBackground />

    <DisplayArrows :region="page.root" />

    <DOMDisplay :region="page.root">
      <DisplayNote
        v-for="(note, index) in page.root.react.notes"
        :key="note.id"
        :note="note"
        :index="index"
      />
    </DOMDisplay>

    <InterregionalArrows :region="page.root" />
    <ArrowCreation :region="page.root" />

    <DisplayBoxSelection />

    <DisplayPanningBoard />
  </div>
</template>

<script setup lang="ts">
import { isMouseOverScrollbar } from '@stdlib/misc';
import { appRuntime } from 'src/core/app-runtime-state';
import type { Page } from 'src/features/canvas/page';
import { isCtrlDown } from 'src/shared/utils/misc';
import { inject } from 'vue';

import DisplayNote from '../notes/DisplayNote.vue';
import ArrowCreation from './ArrowCreation.vue';
import DisplayArrows from './DisplayArrows.vue';
import DisplayBackground from './DisplayBackground.vue';
import DisplayBoxSelection from './DisplayBoxSelection.vue';
import DisplayPanningBoard from './DisplayPanningBoard.vue';
import DOMDisplay from './DOMDisplay.vue';
import InterregionalArrows from './InterregionalArrows.vue';

const page = inject<Page>('page')!;

function onWheel(event: WheelEvent) {
  page.zooming.perform(event);
}

function onLeftPointerDown(event: PointerEvent) {
  if (isMouseOverScrollbar(event)) {
    return;
  }

  page.pinching.addPointer(event);

  if (page.pinching.react.active) {
    event.stopPropagation();
  }
}

async function onLeftPointerUp(event: PointerEvent) {
  if (
    page.arrowCreation.react.active &&
    (isCtrlDown(event) || appRuntime.mobileAltKey)
  ) {
    event.stopPropagation();

    page.arrowCreation.react.active = false;

    const clientPos = page.pos.eventToClient(event);
    const worldPos = page.pos.clientToWorld(clientPos);

    const note = await page.creation.create({
      region: page.root,
      worldPos,
    });

    if (note != null) {
      page.arrowCreation.finish({ note, anchor: null });

      page.selection.set(note);
    }
  }
}

function onMiddlePointerDown(event: PointerEvent) {
  page.panning.start(event);
}

function onMiddleAuxClick(event: MouseEvent) {
  if (page.panning.react.active) {
    event.preventDefault();
  }
}
</script>
