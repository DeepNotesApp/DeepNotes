<template>
  <CustomDialog ref="dialogRef">
    <template #header>
      <div
        style="padding: 12px 20px"
        class="relative"
      >
        <div class="text-xl/8 font-medium">Take screenshot</div>
      </div>
    </template>

    <template #body>
      <div
        style="padding: 20px; display: flex; flex-direction: column"
        class="relative"
      >
        <q-input
          label="Margin (px):"
          type="number"
          filled
          dense
          v-model="margin"
          style="width: 160px"
        />

        <Gap style="height: 16px" />

        <q-input
          label="Scale (%):"
          type="number"
          filled
          dense
          v-model="scale"
          style="width: 160px"
        />
      </div>
    </template>

    <template #footer>
      <div class="flex flex-wrap items-center justify-end gap-2 p-2">
        <DeepBtn
          flat
          label="Cancel"
          color="negative"
          @click="dialogRef.onDialogCancel()"
        />

        <DeepBtn
          flat
          label="Ok"
          color="primary"
          @click="takeScreenshot()"
        />
      </div>
    </template>
  </CustomDialog>
</template>

<script lang="ts">
const margin = ref(100);

const scale = ref(100);
</script>

<script setup lang="ts">
import { saveAs } from 'file-saver';
import html2canvas from 'html2canvas';
import type { IRegionElemsOutput } from 'src/features/canvas/regions/region';
import { usePages } from 'src/features/pages/use-pages';
import { makeColorsReadable } from 'src/features/toolbar/screenshot-colors';
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { nextTick, ref } from 'vue';

const pages = usePages();

const dialogRef = ref() as Ref<InstanceType<typeof CustomDialog>>;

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
        scale: (1 / page.camera.zoom) * (scale.value / 100),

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

  dialogRef.value.onDialogOK();
}
</script>
