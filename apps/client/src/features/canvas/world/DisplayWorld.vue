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
import { injectStrict } from 'src/shared/utils/inject-strict';
import { isCtrlDown } from 'src/shared/utils/misc';

import DisplayNote from '../notes/DisplayNote.vue';
import ArrowCreation from './ArrowCreation.vue';
import DisplayArrows from './DisplayArrows.vue';
import DisplayBackground from './DisplayBackground.vue';
import DisplayBoxSelection from './DisplayBoxSelection.vue';
import DisplayPanningBoard from './DisplayPanningBoard.vue';
import DOMDisplay from './DOMDisplay.vue';
import InterregionalArrows from './InterregionalArrows.vue';

const page = injectStrict<Page>('page');

function onWheel(event: WheelEvent) {
  page.zooming.perform(event);
}

function onLeftPointerDown(event: PointerEvent) {
  if (isMouseOverScrollbar(event)) {
    return;
  }

  page.pinching.addPointer(event);

  if (page.pinching.active) {
    event.stopPropagation();
  }
}

async function onLeftPointerUp(event: PointerEvent) {
  if (
    page.arrowCreation.active &&
    (isCtrlDown(event) || appRuntime.mobileAltKey)
  ) {
    event.stopPropagation();

    await page.arrowCreation.finishInNewNote({
      region: page.root,
      worldPos: page.pos.eventToWorld(event),
    });
  }
}

function onMiddlePointerDown(event: PointerEvent) {
  page.panning.start(event);
}

function onMiddleAuxClick(event: MouseEvent) {
  if (page.panning.active) {
    event.preventDefault();
  }
}
</script>
