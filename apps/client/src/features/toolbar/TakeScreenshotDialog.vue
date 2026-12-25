<template>
  <Dialog
    ref="dialogRef"
    title="Take screenshot"
    submit="Download"
    @submit="takeScreenshot()"
  >
    <div class="grid grid-cols-2 gap-3">
      <TextField
        v-model="margin"
        label="Margin (px)"
        type="number"
      />

      <TextField
        v-model="scale"
        label="Scale (%)"
        type="number"
      />
    </div>
  </Dialog>
</template>

<script lang="ts">
// Kept for the next screenshot. A field gives its text
const margin = ref<number | string>(100);
const scale = ref<number | string>(100);
</script>

<script setup lang="ts">
import { saveAs } from 'file-saver';
import html2canvas from 'html2canvas';
import type { IRegionElemsOutput } from 'src/features/canvas/regions/region';
import { usePages } from 'src/features/pages/use-pages';
import { makeColorsReadable } from 'src/features/toolbar/screenshot-colors';
import Dialog from 'src/shared/ui/dialog/Dialog.vue';
import TextField from 'src/shared/ui/form/TextField.vue';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { nextTick, ref } from 'vue';

const pages = usePages();

const dialogRef = ref() as Ref<InstanceType<typeof Dialog>>;

async function takeScreenshot() {
  const page = pages.page;

  if (page == null) {
    return;
  }

  let regionElems: IRegionElemsOutput;

  if (page.selection.notes.length > 0 || page.selection.arrows.length > 0) {
    regionElems = page.selection;
  } else {
    regionElems = page.root.react;
  }

  const worldRect = page.regions.getWorldRect(regionElems);

  if (worldRect == null) {
    return;
  }

  const displayRect = page.rects.worldToDisplay(worldRect);

  const selectedElems = page.selection.elems;
  page.selection.clear();

  await nextTick();

  const finalMargin = parseInt(String(margin.value));

  let canvas: HTMLCanvasElement;

  try {
    canvas = await html2canvas(
      document.querySelector(
        `.display-world[data-page-id="${page.id}"]`,
      ) as HTMLElement,
      {
        scale: (1 / page.camera.zoom) * (Number(scale.value) / 100),

        x: -finalMargin * page.camera.zoom + displayRect.topLeft.x,
        y: -finalMargin * page.camera.zoom + displayRect.topLeft.y,

        width: Math.round(
          (finalMargin + worldRect.size.x + finalMargin) * page.camera.zoom,
        ),
        height: Math.round(
          (finalMargin + worldRect.size.y + finalMargin) * page.camera.zoom,
        ),

        useCORS: true,
        allowTaint: true,

        onclone: makeColorsReadable,
      },
    );
  } catch (error) {
    handleError(error);
    return;
  } finally {
    page.selection.set(...selectedElems);
  }

  const dataUrl = canvas.toDataURL('image/png');

  saveAs(dataUrl, 'DeepNotes-screenshot.png');

  dialogRef.value.ok();
}
</script>
