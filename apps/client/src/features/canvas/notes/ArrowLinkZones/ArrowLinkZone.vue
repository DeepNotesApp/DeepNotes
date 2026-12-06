<template>
  <polygon
    :points="points"
    class="arrow-link-zone"
    :style="{
      opacity: pointerOver ? 0.3 : 0,
    }"
    @pointerover="pointerOver = true"
    @pointerout="pointerOver = false"
    @pointerup.left="onLeftPointerUp"
  ></polygon>
</template>

<script setup lang="ts">
import type { IVec2 } from '@stdlib/misc';
import type { PageNote } from 'src/features/canvas/notes/note';
import type { Page } from 'src/features/canvas/page';
import { keyDown } from 'src/features/pages/composables/use-key-state-tracking';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { ref, watchEffect } from 'vue';

const props = defineProps<{
  points: string;
  anchor: IVec2 | null;
}>();

const page = injectStrict<Page>('page');
const note = injectStrict<PageNote>('note');

const pointerOver = ref(false);

// What the loose end of the arrow being made is aimed at while the pointer is here
const target = {
  note,
  get anchor() {
    return props.anchor;
  },
};

watchEffect(() => {
  if (pointerOver.value && !keyDown['Control']) {
    page.arrowCreation.aim(target);
  } else {
    page.arrowCreation.release(target);
  }
});

function onLeftPointerUp() {
  if (!keyDown['Control']) {
    page.arrowCreation.finish({ note, anchor: props.anchor });
  }
}
</script>

<style scoped lang="scss">
.arrow-link-zone {
  fill: var(--primary);

  opacity: 0;
}
</style>
