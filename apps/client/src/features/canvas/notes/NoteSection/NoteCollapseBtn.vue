<template>
  <div
    v-if="
      note.react.collab.collapsing.enabled && note.react.topSection === section
    "
    class="flex-none"
  >
    <button
      type="button"
      :aria-label="note.react.collapsing.collapsed ? 'Expand' : 'Collapse'"
      class="note-collapse-button"
      :style="{
        height: note.react.numEnabledSections === 1 ? '36.45px' : '100%',
        'border-bottom-right-radius':
          section === note.react.bottomSection ? '6px' : '0',
      }"
      @click.left.stop.prevent="onClick"
      @pointerdown.left.stop
      @dblclick.left.stop
    >
      <AppIcon
        :name="
          note.react.collapsing.collapsed
            ? 'mdi-chevron-down'
            : 'mdi-chevron-up'
        "
      />
    </button>
  </div>
</template>

<script setup lang="ts">
import { negateProp } from '@stdlib/misc';
import type { NoteSection, PageNote } from 'src/features/canvas/notes/note';
import AppIcon from 'src/shared/components/AppIcon.vue';
import { injectStrict } from 'src/shared/utils/inject-strict';

defineProps<{
  section: NoteSection;
}>();

const note = injectStrict<PageNote>('note');

function onClick() {
  note.bringToTop();

  negateProp(note.react.collapsing, 'collapsed');
}
</script>

<style scoped>
.note-collapse-button {
  color: var(--note-fg); /* Fix color on note links */

  display: grid;
  place-items: center;
  width: 32px;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;

  border-top-left-radius: 0;
  border-bottom-left-radius: 0;

  border-top-right-radius: 6px;
}
.note-collapse-button:hover {
  background: var(--hover);
}
</style>
