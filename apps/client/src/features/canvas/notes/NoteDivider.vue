<template>
  <div
    v-if="
      !note.react.collapsing.collapsed &&
      note.react[section].visible &&
      note.react.bottomSection !== section
    "
    style="position: relative"
  >
    <Separator
      style="background: color-mix(in srgb, var(--foreground) 35%, transparent)"
    />

    <NoteResizeBar
      side="s"
      :section="section"
    />

    <NoteResizeHandle
      v-if="note.react.floating"
      side="sw"
      :section="section"
      style="margin-top: -0.5px"
    />

    <NoteResizeHandle
      v-if="!note.react.width.stretched"
      side="se"
      :section="section"
      style="margin-top: -0.5px"
    />
  </div>
</template>

<script setup lang="ts">
import type { NoteSection, PageNote } from 'src/features/canvas/notes/note';
import { Separator } from 'src/shared/ui/separator';
import { injectStrict } from 'src/shared/utils/inject-strict';

import NoteResizeBar from './NoteResizeHandles/NoteResizeBar.vue';
import NoteResizeHandle from './NoteResizeHandles/NoteResizeHandle.vue';

defineProps<{
  section: NoteSection;
}>();

const note = injectStrict<PageNote>('note');
</script>
