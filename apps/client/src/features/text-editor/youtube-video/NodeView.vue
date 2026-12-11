<template>
  <NodeViewWrapper
    as="div"
    class="youtube-wrapper"
    data-youtube-video
  >
    <iframe
      v-if="embedUrl != null"
      ref="youtubeElem"
      :src="embedUrl"
      :width="frameSize(node.attrs.width)"
      :height="frameSize(node.attrs.height)"
      title="YouTube video"
      allowfullscreen
      referrerpolicy="strict-origin-when-cross-origin"
      :style="{
        'pointer-events': pointerDown ? 'none' : undefined,
      }"
    ></iframe>
    <span
      v-else
      class="invalid-video"
      >Not a YouTube video address</span
    >

    <div
      v-if="!viewport.readOnly"
      class="resize-handle"
      @pointerdown.left.stop.prevent="onResizeHandleLeftPointerDown"
      :style="{
        transform: `scale(${1 / viewport.zoom})`,
      }"
    ></div>
  </NodeViewWrapper>
</template>

<script setup lang="ts">
import { listenPointerEvents, Vec2 } from '@stdlib/misc';
import { nodeViewProps } from '@tiptap/vue-3';
import { NodeViewWrapper } from '@tiptap/vue-3';
import { useEventListener } from '@vueuse/core';
import { useEditorViewport } from 'src/features/text-editor/editor-viewport';
import { youtubeResizing } from 'src/features/text-editor/resizing';
import { computed, ref } from 'vue';

import { frameSize, getYoutubeEmbedUrl } from './utils';

const viewport = useEditorViewport();

const props = defineProps(nodeViewProps);

const embedUrl = computed(() =>
  getYoutubeEmbedUrl(props.node.attrs.src, props.node.attrs.start),
);

const youtubeElem = ref<Element>();

let startSize = new Vec2();
let startPos = new Vec2();

function onResizeHandleLeftPointerDown(event: PointerEvent) {
  if (youtubeElem.value == null) {
    return;
  }

  startSize = new Vec2(
    youtubeElem.value.clientWidth,
    youtubeElem.value.clientHeight,
  );
  startPos = new Vec2(event.clientX, event.clientY);

  youtubeResizing.active = true;

  listenPointerEvents(event, {
    move: (event) => {
      props.updateAttributes({
        width: startSize.x + (event.clientX - startPos.x) / viewport.zoom,
        height: startSize.y + (event.clientY - startPos.y) / viewport.zoom,
      });
    },
    up: () => {
      setTimeout(() => {
        youtubeResizing.active = false;
      });
    },
  });
}

const pointerDown = ref(false);

useEventListener(
  'pointerdown',
  (event) => {
    pointerDown.value = true;

    listenPointerEvents(event, {
      up: () => (pointerDown.value = false),
    });
  },
  { capture: true },
);
</script>

<style lang="scss" scoped>
.youtube-wrapper {
  display: inline-flex;
  flex-grow: 0;

  position: relative;

  > .invalid-video {
    padding: 4px 8px;

    border: 1px dashed var(--border);
    border-radius: 4px;
  }

  > .resize-handle {
    position: absolute;

    border: 1px solid var(--border);
    border-radius: 9999px;

    right: -6px;
    bottom: -6px;
    width: 12px;
    height: 12px;

    background-color: white;

    transition: opacity 0.3s ease;

    opacity: 0;

    cursor: nwse-resize;
  }

  &:hover > .resize-handle {
    opacity: 1;
  }
}
</style>
