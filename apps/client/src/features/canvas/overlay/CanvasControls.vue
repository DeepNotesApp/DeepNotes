<template>
  <div class="canvas-controls">
    <ToolbarBtn
      tooltip="Undo"
      icon="mdi-undo"
      :disable="page.react.readOnly || !page.undoRedo.react.canUndo"
      @click="page.undoRedo.undo()"
    />

    <ToolbarBtn
      tooltip="Redo"
      icon="mdi-redo"
      :disable="page.react.readOnly || !page.undoRedo.react.canRedo"
      @click="page.undoRedo.redo()"
    />

    <q-separator vertical />

    <ToolbarBtn
      tooltip="Find and replace"
      icon="mdi-find-replace"
      :active="page.findAndReplace.react.active"
      @click="toggleFindAndReplace"
    />

    <ToolbarBtn
      tooltip="Take screenshot"
      icon="mdi-camera-outline"
      @click="$q.dialog({ component: TakeScreenshotDialog })"
    />

    <q-separator vertical />

    <ToolbarBtn
      tooltip="Fit to screen"
      icon="mdi-image-filter-center-focus-weak"
      @click="page.camera.fitToScreen()"
    />

    <button
      type="button"
      class="zoom"
      @click="page.camera.resetZoom()"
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
import { usePages } from 'src/features/pages/use-pages';
import TakeScreenshotDialog from 'src/features/toolbar/TakeScreenshotDialog.vue';
import ToolbarBtn from 'src/shared/components/ToolbarBtn.vue';
import { computed } from 'vue';

const pages = usePages();

const page = computed(() => pages.page);

function toggleFindAndReplace() {
  page.value.findAndReplace.react.active =
    !page.value.findAndReplace.react.active;
  page.value.findAndReplace.react.replace = true;
}
</script>

<style scoped>
/* Everything that acts on the canvas as a whole, in one place */
.canvas-controls {
  position: absolute;
  right: 12px;
  bottom: 12px;
  display: flex;
  align-items: center;
  padding: 3px 4px;
  border: 1px solid var(--border);
  border-radius: calc(var(--radius) + 4px);
  background-color: var(--card);
  pointer-events: auto;
}

.q-separator {
  margin: 8px 6px;
  align-self: stretch;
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
