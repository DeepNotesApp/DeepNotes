<template>
  <div
    style="position: absolute; top: 0; right: 0; bottom: 0; left: 0"
    @pointerdown.left="onLeftPointerDown"
    @click.left="onLeftClick"
  >
    <div class="display-background"></div>

    <DisplayGrid />

    <div
      v-if="uiStore().loggedIn && page.root.react.notes.length === 0"
      style="
        position: absolute;
        top: 0;
        right: 0;
        bottom: 0;
        left: 0;
        pointer-events: none;
        display: grid;
        place-items: center;
      "
    >
      <div>
        <div>Double-click anywhere</div>
        <div>to create a note.</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { uiStore } from 'src/core/stores';
import type { Page } from 'src/features/canvas/page';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { createDoubleClickChecker, isCtrlDown } from 'src/shared/utils/misc';
import { touchModifiers } from 'src/shared/utils/touch-modifiers';

import DisplayGrid from './DisplayGrid.vue';

const page = injectStrict<Page>('page');

function onLeftPointerDown(event: PointerEvent) {
  page.editing.stop();

  if (!isCtrlDown(event) && !event.shiftKey && !touchModifiers.alt) {
    page.selection.clear(page.root);
  }

  page.boxSelection.start(event, page.root);

  page.display.fix();
}

const checkDoubleClick = createDoubleClickChecker();

async function onLeftClick(event: MouseEvent) {
  if (checkDoubleClick(event)) {
    const clientPos = page.pos.eventToClient(event);
    const worldPos = page.pos.clientToWorld(clientPos);

    await page.creation.create({
      region: page.root,
      worldPos,
    });
  }
}
</script>

<style scoped>
.display-background {
  position: absolute;

  top: -999999px;
  right: -999999px;
  bottom: -999999px;
  left: -999999px;

  background-color: var(--canvas);
}
</style>
