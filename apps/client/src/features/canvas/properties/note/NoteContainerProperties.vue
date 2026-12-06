<template>
  <PanelSection title="Container">
    <div class="check-row">
      <Checkbox
        label="Container"
        class="container-checkbox"
        :disable="page.readOnly"
        :model-value="note.react.collab.container.enabled"
        @update:model-value="
          (event) => {
            changeProp(event, (selectedNote, value) => {
              selectedNote.react.collab.body.enabled ||=
                selectedNote.react.numEnabledSections === 1 && !value;
              selectedNote.react.collab.container.enabled = value;
            });

            if (tutorial.step === 3) {
              tutorial.step++;
            }
          }
        "
      >
        <TutorialTooltip
          v-if="tutorial.isNewUser && tutorial.step === 3"
          ref="containerTooltip"
          pos="bottom"
        >
          <div v-html="containerTooltipHTML"></div>
        </TutorialTooltip>
      </Checkbox>

      <Checkbox
        label="Spatial"
        :model-value="note.react.collab.container.spatial"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.container.spatial = value;
          })
        "
        :disable="page.readOnly || !note.react.collab.container.enabled"
      />
    </div>

    <div class="check-row">
      <Checkbox
        label="Horizontal"
        :model-value="note.react.collab.container.horizontal"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.container.horizontal = value;
          })
        "
        :disable="
          page.readOnly ||
          !note.react.collab.container.enabled ||
          note.react.collab.container.spatial
        "
      />

      <Checkbox
        label="Stretch children"
        :model-value="note.react.collab.container.stretchChildren"
        @update:model-value="
          changeProp($event, (selectedNote, value) => {
            selectedNote.react.collab.container.stretchChildren = value;
          })
        "
        :disable="
          page.readOnly ||
          !note.react.collab.container.enabled ||
          note.react.collab.container.horizontal ||
          note.react.collab.container.spatial
        "
      />
    </div>

    <Checkbox
      label="Wrap children"
      :model-value="note.react.collab.container.wrapChildren"
      @update:model-value="
        changeProp($event, (selectedNote, value) => {
          selectedNote.react.collab.container.wrapChildren = value;
        })
      "
      :disable="
        page.readOnly ||
        !note.react.collab.container.enabled ||
        note.react.collab.container.spatial
      "
    />

    <Checkbox
      label="Force color inheritance"
      :model-value="note.react.collab.container.forceColorInheritance"
      @update:model-value="
        changeProp($event, (selectedNote, value) => {
          selectedNote.react.collab.container.forceColorInheritance = value;
        })
      "
      :disable="page.readOnly || !note.react.collab.container.enabled"
    />

    <Gap style="height: 24px" />

    <DeepBtn
      label="Reverse children"
      icon="mdi-swap-vertical"
      :disable="
        page.readOnly ||
        note.react.collab.container.spatial ||
        note.react.notes.length < 2
      "
      color="primary"
      @click="
        changeProp($event, (selectedNote, value) => {
          selectedNote.reverseChildren();
        })
      "
    />

    <input
      ref="fileInput"
      style="display: none"
      type="file"
      accept=".txt, .md"
      multiple
      @change="onFileChange"
    />

    <DeepBtn
      label="Import children from files"
      icon="mdi-import"
      :disable="
        page.readOnly ||
        (note.react.collab.container.enabled && note.react.container.spatial)
      "
      color="primary"
      @click="importChildrenFromFiles"
    />
  </PanelSection>
</template>

<script setup lang="ts">
import { useIntervalFn } from '@vueuse/core';
import showdown from 'showdown';
import { tutorialStore } from 'src/core/stores';
import type { PageNote } from 'src/features/canvas/notes/note';
import type { Page } from 'src/features/canvas/page';
import Checkbox from 'src/shared/components/Checkbox.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import TutorialTooltip from 'src/shared/components/TutorialTooltip.vue';
import { injectStrict } from 'src/shared/utils/inject-strict';
import type { Ref } from 'vue';
import { computed, ref } from 'vue';

import PanelSection from '../PanelSection.vue';

const tutorial = tutorialStore();

const page = injectStrict<Ref<Page>>('page');

const note = computed(() => page.value.activeElem.value as PageNote);

const containerTooltipHTML =
  'Click here to enable<br/> the <b>note container</b>.<br/>This allows to place<br/>notes within eachother.';

const containerTooltip = ref<InstanceType<typeof TutorialTooltip>>();

useIntervalFn(() => {
  if (tutorial.isNewUser) {
    containerTooltip.value?.updatePosition();
  }
}, 1);

const fileInput = ref<HTMLInputElement>();

function changeProp(value: any, func: (note: PageNote, value: any) => void) {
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
        const converter = new showdown.Converter({
          emoji: true,
          parseImgDimensions: true,
          strikethrough: true,
          tables: true,
          underline: true,
        });

        converter.addExtension(() => [
          {
            type: 'output',
            regex: /\$(.+?)\$/g,
            replace: '<inline-math>$1</inline-math>',
          },
          {
            type: 'output',
            regex: /\$\$((?:.|\n)+?)\$\$/g,
            replace: '<math-block>$1</math-block>',
          },
        ]);

        const initialHTML = converter
          .makeHtml(content)
          .replaceAll('\n', '')
          .replaceAll(/<br \/> +/g, '<br />');

        const parser = new DOMParser();
        const parsedDoc = parser.parseFromString(initialHTML, 'text/html');

        // Fix math blocks

        for (const mathBlock of Array.from(
          parsedDoc.querySelectorAll('p > math-block'),
        )) {
          const parent = mathBlock.parentElement;

          if (parent != null) {
            parent.outerHTML = mathBlock.outerHTML;
          }
        }

        // Fix blockquotes

        for (const paragraph of Array.from(
          parsedDoc.querySelectorAll('blockquote > p'),
        )) {
          const parent = paragraph.parentElement;

          if (parent != null) {
            parent.innerHTML = paragraph.outerHTML;
          }
        }

        const finalHTML = parsedDoc.body.innerHTML;

        childNote.react.editors[0]?.commands.insertContent(finalHTML);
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

  fileInput.value = undefined;
}

async function importChildrenFromFiles() {
  if ((window as any).showOpenFilePicker == null) {
    fileInput.value?.click();
  } else {
    const fileHandles = await (window as any).showOpenFilePicker({
      multiple: true,

      types: [
        {
          description: 'Markdown file',
          accept: { 'text/markdown': ['.md'] },
        },
      ],
    });

    const files = await Promise.all(
      fileHandles.map((fileHandle: any) => fileHandle.getFile()),
    );

    await importChildrenFromFilesAux(files);
  }
}
</script>
