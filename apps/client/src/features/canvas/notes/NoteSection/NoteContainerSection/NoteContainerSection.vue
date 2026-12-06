<template>
  <NoteSection section="container">
    <NoteSpatialContainer v-if="note.react.collab.container.spatial" />
    <NoteListContainer v-else />
  </NoteSection>
</template>

<script setup lang="ts">
import type { PageNote } from 'src/features/canvas/notes/note';
import { injectStrict } from 'src/shared/utils/inject-strict';

import NoteSection from '../NoteSection.vue';
import NoteListContainer from './NoteListContainer.vue';
import NoteSpatialContainer from './NoteSpatialContainer.vue';

const note = injectStrict<PageNote>('note');
</script>
