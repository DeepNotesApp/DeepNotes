<template>
  <PanelSection title="Selection">
    <PanelButton
      icon="mdi-selection-multiple"
      v-if="pageSelectionStore().selectedPages.has(page.id)"
      @click="deselectPage"
    >
      Deselect this page
    </PanelButton>
    <PanelButton
      icon="mdi-selection-multiple"
      v-else
      @click="selectPage"
    >
      Select this page
    </PanelButton>

    <PanelButton
      icon="mdi-selection-multiple"
      @click="selectLinkedPages"
    >
      Select linked pages
    </PanelButton>
  </PanelSection>
</template>

<script setup lang="ts">
import type { Page } from 'src/features/canvas/page';
import { showToast } from 'src/shared/ui/toast';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { pageSelectionStore } from 'src/stores/page-selection';
import type { Ref } from 'vue';

import PanelButton from '../PanelButton.vue';
import PanelSection from '../PanelSection.vue';

const page = injectStrict<Ref<Page>>('page');

function selectPage() {
  pageSelectionStore().selectedPages.add(page.value.id);

  showToast({
    message: 'Page added to selection.',
    type: 'positive',
    timeout: 1000,
  });
}

function deselectPage() {
  pageSelectionStore().selectedPages.delete(page.value.id);

  showToast({
    message: 'Page removed from selection.',
    type: 'negative',
    timeout: 1000,
  });
}

function selectLinkedPages() {
  for (const note of Object.values(page.value.notes.react.map)) {
    const headMatches = (
      note.react.collab.head.value.toDOM().textContent ?? ''
    ).matchAll(/(?:\/pages\/([\w-]{21})\b)/g);

    const bodyMatches = (
      note.react.collab.head.value.toDOM().textContent ?? ''
    ).matchAll(/(?:\/pages\/([\w-]{21})\b)/g);

    const linkMatches = note.react.collab.link.matchAll(
      /^(?:https:\/\/deepnotes.app\/pages\/([\w-]{21})|\/pages\/([\w-]{21})|([\w-]{21}))$/g,
    );

    const matches = [...headMatches, ...bodyMatches, ...linkMatches];

    for (const match of matches) {
      for (let i = 1; i < match.length; i++) {
        if (match[i] != null && match[i] !== page.value.id) {
          pageSelectionStore().selectedPages.add(match[i]);
        }
      }
    }
  }

  showToast({
    message: 'Linked pages added to selection.',
    type: 'positive',
    timeout: 1000,
  });
}
</script>
