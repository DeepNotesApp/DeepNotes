<template>
  <div
    v-if="note.react.collab[section].enabled"
    v-show="
      !(
        !note.react[section].visible &&
        note.react.collab.width.collapsed === 'Minimum'
      )
    "
    :style="{
      height: note.react[section].visible ? undefined : '0px',
      overflow: note.react[section].visible ? undefined : 'hidden',
    }"
  >
    <div
      :class="`note-${section}-section`"
      class="flex flex-nowrap!"
      :style="{
        height: note.style.heightCSS(section),
        'min-height':
          section === 'container'
            ? note.react.notes.length === 0
              ? '72px'
              : '52.5px'
            : '36.45px',
      }"
    >
      <slot></slot>

      <NoteCollapseBtn :section="section" />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { NoteSection, PageNote } from 'src/features/canvas/notes/note';
import { injectStrict } from 'src/shared/utils/inject-strict';

import NoteCollapseBtn from './NoteCollapseBtn.vue';

defineProps<{
  section: NoteSection;
}>();

const note = injectStrict<PageNote>('note');
</script>
