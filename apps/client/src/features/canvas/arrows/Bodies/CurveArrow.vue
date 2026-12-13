<template>
  <path
    ref="bodyElem"
    class="arrow"
    :stroke="arrow.style.stroke"
    :d="getPathDefinition()"
    :stroke-dasharray="
      arrow.react.collab.bodyStyle === 'dashed' ? '6,6' : undefined
    "
  />

  <path
    class="arrow-hitbox"
    :d="getPathDefinition()"
    v-bind="$attrs"
  />
</template>

<script lang="ts">
export default {
  inheritAttrs: false,
};
</script>

<script setup lang="ts">
import { Vec2 } from '@stdlib/misc';
import type { PageArrow } from 'src/features/canvas/arrows/arrow';
import { arrowCurveControls } from 'src/features/canvas/arrows/arrow-geometry';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { trackReads } from 'src/shared/utils/track-reads';
import { nextTick, ref, watchEffect } from 'vue';

const arrow = injectStrict<PageArrow>('arrow');

const bodyElem = ref<SVGPathElement>();

watchEffect(async () => {
  if (!arrow.react.valid) {
    return;
  }

  trackReads(arrow.react.sourceHeadPos, arrow.react.targetHeadPos);

  await nextTick();

  if (bodyElem.value == null) {
    return;
  }

  arrow.reportCenterPos(
    new Vec2(
      bodyElem.value.getPointAtLength(bodyElem.value.getTotalLength() / 2),
    ),
  );
});

function getPathDefinition() {
  const { sourceHeadPos: source, targetHeadPos: target } = arrow.react;

  const controls = arrowCurveControls({
    normals: arrow.react.normals,
    headPos: { source, target },
  });

  return `M ${source.x}, ${source.y}
        C ${controls.source.x}, ${controls.source.y},
        ${controls.target.x}, ${controls.target.y},
        ${target.x}, ${target.y}`;
}
</script>
