<template>
  <div v-if="note.react.region.type === 'note' && page.dragging.active">
    <NoteDropZone
      :parent-note="note.react.region"
      :index="note.react.index"
      :style="{
        top: horizontal ? '0' : '0%',
        bottom: horizontal ? '0' : '50%',
        left: horizontal ? '0%' : '0',
        right: horizontal ? '50%' : '0',
      }"
    />

    <NoteDropZone
      :parent-note="note.react.region"
      :index="note.react.index + 1"
      :style="{
        top: horizontal ? '0' : '50%',
        bottom: horizontal ? '0' : '0%',
        left: horizontal ? '50%' : '0',
        right: horizontal ? '0%' : '0',
      }"
    />
  </div>
</template>

<script setup lang="ts">
import type { PageNote } from 'src/features/canvas/notes/note';
import type { Page } from 'src/features/canvas/page';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { computed } from 'vue';

import NoteDropZone from './NoteDropZone.vue';

const note = injectStrict<PageNote>('note');
const page = injectStrict<Page>('page');

// Which way the parent container lays its notes out
const horizontal = computed(
  () => (note.react.region as PageNote).react.collab.container.horizontal,
);
</script>
