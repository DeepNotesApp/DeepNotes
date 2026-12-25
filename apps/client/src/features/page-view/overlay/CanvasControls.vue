<template>
  <div
    class="canvas-controls"
    data-covers-canvas="bottom"
  >
    <ToolbarBtn
      tooltip="Undo"
      icon="mdi-undo"
      :disable="page.readOnly || !page.undoRedo.canUndo"
      @click="page.undoRedo.undo()"
    />

    <ToolbarBtn
      tooltip="Redo"
      icon="mdi-redo"
      :disable="page.readOnly || !page.undoRedo.canRedo"
      @click="page.undoRedo.redo()"
    />

    <Separator
      orientation="vertical"
      class="mx-1.5 my-2 self-stretch data-[orientation=vertical]:h-auto"
    />

    <ToolbarBtn
      tooltip="Find and replace"
      icon="mdi-find-replace"
      :active="page.findAndReplace.active"
      @click="toggleFindAndReplace"
    />

    <ToolbarBtn
      tooltip="Take screenshot"
      icon="mdi-camera-outline"
      @click="openDialog(TakeScreenshotDialog)"
    />

    <Separator
      orientation="vertical"
      class="mx-1.5 my-2 self-stretch data-[orientation=vertical]:h-auto"
    />

    <ToolbarBtn
      tooltip="Fit to screen"
      icon="mdi-image-filter-center-focus-weak"
      @click="page.zooming.fitToScreen()"
    />

    <button
      type="button"
      class="zoom"
      @click="page.zooming.resetZoom()"
    >
      {{ Math.round(page.camera.zoom * 100) }}%

      <q-tooltip
        anchor="top middle"
        self="bottom middle"
        :offset="[0, 6]"
      >
        Reset zoom
      </q-tooltip>
    </button>
  </div>
</template>

<script setup lang="ts">
import type { Page } from 'src/features/canvas/page';
import TakeScreenshotDialog from 'src/features/toolbar/TakeScreenshotDialog.vue';
import ToolbarBtn from 'src/shared/components/ToolbarBtn.vue';
import { openDialog } from 'src/shared/ui/dialog';
import { Separator } from 'src/shared/ui/separator';

const props = defineProps<{ page: Page }>();

function toggleFindAndReplace() {
  props.page.findAndReplace.toggleMode(true);
}
</script>

<style scoped>
/* Everything that acts on the canvas as a whole, in one place */
.canvas-controls {
  flex: none;
  display: flex;
  align-items: center;
  padding: 3px 4px;
  border: 1px solid var(--border);
  border-radius: calc(var(--radius) + 4px);
  background-color: var(--card);
  pointer-events: auto;
}

.zoom {
  min-width: 48px;
  height: 32px;
  padding: 0 6px;
  border: 0;
  border-radius: var(--radius);
  background: none;
  color: var(--muted-foreground);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}
.zoom:hover {
  background: var(--hover);
  color: var(--foreground);
}
</style>
