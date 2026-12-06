<template>
  <div
    v-if="!note.page.readOnly && note.react.selected && !note.react.dragging"
  >
    <template v-if="note.react.floating">
      <NoteResizeHandle side="nw" />
      <NoteResizeBar side="n" />
      <NoteResizeHandle side="ne" />
      <NoteResizeHandle side="sw" />
      <NoteResizeBar side="w" />
    </template>

    <template v-if="!note.react.width.stretched">
      <NoteResizeBar side="e" />
      <NoteResizeHandle side="se" />
    </template>

    <NoteResizeBar side="s" />
  </div>
</template>

<script setup lang="ts">
import type { PageNote } from 'src/features/canvas/notes/note';
import { injectStrict } from 'src/shared/utils/inject-strict';

import NoteResizeBar from './NoteResizeBar.vue';
import NoteResizeHandle from './NoteResizeHandle.vue';

const note = injectStrict<PageNote>('note');
</script>
