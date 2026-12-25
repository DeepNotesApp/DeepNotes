<template>
  <PanelSection title="Container">
    <template #action>
      <Switch
        aria-label="Container"
        :disabled="page.readOnly"
        :model-value="note.react.collab.container.enabled"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.body.enabled ||=
              selectedNote.react.numEnabledSections === 1 && !value;
            selectedNote.react.collab.container.enabled = value;
          })
        "
      />
    </template>

    <template v-if="note.react.collab.container.enabled">
      <Checkbox
        label="Spatial"
        :model-value="note.react.collab.container.spatial"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.container.spatial = value;
          })
        "
        :disabled="page.readOnly"
      />
      <Checkbox
        label="Horizontal"
        :model-value="note.react.collab.container.horizontal"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.container.horizontal = value;
          })
        "
        :disabled="page.readOnly || note.react.collab.container.spatial"
      />
      <Checkbox
        label="Stretch children"
        :model-value="note.react.collab.container.stretchChildren"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.container.stretchChildren = value;
          })
        "
        :disabled="
          page.readOnly ||
          note.react.collab.container.horizontal ||
          note.react.collab.container.spatial
        "
      />
      <Checkbox
        label="Wrap children"
        :model-value="note.react.collab.container.wrapChildren"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.container.wrapChildren = value;
          })
        "
        :disabled="page.readOnly || note.react.collab.container.spatial"
      />
      <Checkbox
        label="Force color inheritance"
        :model-value="note.react.collab.container.forceColorInheritance"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.container.forceColorInheritance = value;
          })
        "
        :disabled="page.readOnly"
      />

      <PanelButton
        icon="mdi-swap-vertical"
        :disabled="
          page.readOnly ||
          note.react.collab.container.spatial ||
          note.react.notes.length < 2
        "
        @click="
          changeProp($event, (selectedNote, value) => {
            selectedNote.reverseChildren();
          })
        "
      >
        Reverse children
      </PanelButton>
    </template>

    <!-- Never seen: the button below opens it -->
    <!-- eslint-disable-next-line vue/no-restricted-html-elements -->
    <input
      ref="fileInput"
      class="hidden"
      type="file"
      accept=".txt, .md"
      multiple
      @change="onFileChange"
    />

    <PanelButton
      icon="mdi-import"
      :disabled="
        page.readOnly ||
        (note.react.collab.container.enabled && note.react.container.spatial)
      "
      @click="importChildrenFromFiles"
    >
      Import children from files
    </PanelButton>
  </PanelSection>
</template>

<script setup lang="ts">
import type { PageNote } from 'src/features/canvas/notes/note';
import type { Page } from 'src/features/canvas/page';
import Checkbox from 'src/shared/ui/form/Checkbox.vue';
import Switch from 'src/shared/ui/form/Switch.vue';
import { pickMarkdownFiles } from 'src/shared/utils/file-picker';
import { injectStrict } from 'src/shared/utils/inject-strict';
import type { Ref } from 'vue';
import { computed, ref } from 'vue';

import PanelButton from '../PanelButton.vue';
import PanelSection from '../PanelSection.vue';

const page = injectStrict<Ref<Page>>('page');

const note = computed(() => page.value.activeElem.value as PageNote);

const fileInput = ref<HTMLInputElement>();

function changeProp<T>(value: T, func: (note: PageNote, value: T) => void) {
  page.value.collab.doc.transact(() => {
    for (const selectedNote of page.value.selection.notes) {
      func(selectedNote, value);
    }
  });
}

async function createChildFromFile(file: File) {
  const fileReader = new FileReader();

  fileReader.onload = async (event) => {
    const content = String(event.target?.result ?? '');

    const childNote = await page.value.creation.create({
      region: note.value,
      center: false,
      edit: false,
    });

    if (childNote != null) {
      childNote.react.collab.head.enabled = true;
      childNote.react.collab.body.enabled = false;
      childNote.react.collab.container.enabled = false;

      if (file.name.endsWith('.md')) {
        // Loaded when a file is imported: few sessions need it
        const { markdownToNoteHtml } = await import('./markdown');

        childNote.react.editors[0]?.commands.insertContent(
          markdownToNoteHtml(content),
        );
      } else {
        childNote.react.editors[0]?.commands.insertContent(content);
      }
    }
  };

  fileReader.readAsText(file);
}

async function importChildrenFromFilesAux(files: File[]) {
  note.value.react.collab.container.enabled = true;
  note.value.react.collab.container.spatial = false;

  for (const file of files) {
    await createChildFromFile(file);
  }
}

async function onFileChange() {
  if (fileInput.value?.files == null || fileInput.value.files.length === 0) {
    return;
  }

  await importChildrenFromFilesAux(Array.from(fileInput.value.files));

  // So that picking the same file again is noticed
  if (fileInput.value != null) {
    fileInput.value.value = '';
  }
}

async function importChildrenFromFiles() {
  const files = await pickMarkdownFiles();

  if (files == null) {
    fileInput.value?.click();
  } else {
    await importChildrenFromFilesAux(files);
  }
}
</script>
