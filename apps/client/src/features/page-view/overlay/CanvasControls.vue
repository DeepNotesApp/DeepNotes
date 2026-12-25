<template>
  <div
    class="canvas-controls"
    data-covers-canvas="bottom"
  >
    <IconButton
      tooltip="Undo"
      icon="mdi-undo"
      :disabled="page.readOnly || !page.undoRedo.canUndo"
      @click="page.undoRedo.undo()"
    />

    <IconButton
      tooltip="Redo"
      icon="mdi-redo"
      :disabled="page.readOnly || !page.undoRedo.canRedo"
      @click="page.undoRedo.redo()"
    />

    <Separator
      orientation="vertical"
      class="mx-1.5 my-2 self-stretch data-[orientation=vertical]:h-auto"
    />

    <IconButton
      tooltip="Find and replace"
      icon="mdi-find-replace"
      :active="page.findAndReplace.active"
      @click="toggleFindAndReplace"
    />

    <IconButton
      tooltip="Take screenshot"
      icon="mdi-camera-outline"
      @click="openDialog(TakeScreenshotDialog)"
    />

    <Separator
      orientation="vertical"
      class="mx-1.5 my-2 self-stretch data-[orientation=vertical]:h-auto"
    />

    <IconButton
      tooltip="Fit to screen"
      icon="mdi-image-filter-center-focus-weak"
      @click="page.zooming.fitToScreen()"
    />

    <Tooltip text="Reset zoom">
      <Button
        variant="ghost"
        class="min-w-12 px-1.5 font-normal text-muted-foreground tabular-nums hover:text-foreground"
        @click="page.zooming.resetZoom()"
      >
        {{ Math.round(page.camera.zoom * 100) }}%
      </Button>
    </Tooltip>
  </div>
</template>

<script setup lang="ts">
import type { Page } from 'src/features/canvas/page';
import TakeScreenshotDialog from 'src/features/toolbar/TakeScreenshotDialog.vue';
import Button from 'src/shared/ui/button/Button.vue';
import IconButton from 'src/shared/ui/button/IconButton.vue';
import { openDialog } from 'src/shared/ui/dialog';
import { Separator } from 'src/shared/ui/separator';
import { Tooltip } from 'src/shared/ui/tooltip';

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
  padding: 4px;
  border: 1px solid var(--border);
  border-radius: var(--radius-surface);
  background-color: var(--card);
  pointer-events: auto;
}
</style>
