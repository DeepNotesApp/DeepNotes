<template>
  <div
    class="arrow-creation"
    v-if="page.arrowCreation.active"
  >
    <SVGDisplay :region="region">
      <DisplayArrow :arrow="page.arrowCreation.fakeArrow" />
    </SVGDisplay>

    <DOMDisplay :region="region">
      <ArrowLabel :arrow="page.arrowCreation.fakeArrow" />
    </DOMDisplay>
  </div>
</template>

<script setup lang="ts">
import type { Page } from 'src/features/canvas/page';
import type { PageRegion } from 'src/features/canvas/regions/region';
import { injectStrict } from 'src/shared/utils/inject-strict';

import ArrowLabel from '../arrows/ArrowLabel.vue';
import DisplayArrow from '../arrows/DisplayArrow.vue';
import DOMDisplay from './DOMDisplay.vue';
import SVGDisplay from './SVGDisplay.vue';

defineProps<{
  region: PageRegion;
}>();

const page = injectStrict<Page>('page');
</script>

<style scoped lang="scss">
.arrow-creation,
.arrow-creation :deep(*) {
  pointer-events: none !important;
}
</style>
