<template>
  <PanelSection>
    <DeepBtn
      label="Export"
      icon="mdi-export"
      color="primary"
    >
      <q-menu
        anchor="top middle"
        self="bottom middle"
        :offset="[0, 2]"
        style="width: 244px"
        auto-close
      >
        <div>
          <ListItem
            clickable
            @click="copyAsMarkdown({ includeDescendants: false })"
          >
            <ListItemSection avatar>
              <AppIcon name="mdi-content-copy" />
            </ListItemSection>

            <ListItemSection>
              <ListItemLabel>Copy as markdown</ListItemLabel>
            </ListItemSection>
          </ListItem>

          <ListItem
            clickable
            @click="copyAsMarkdown({ includeDescendants: true })"
          >
            <ListItemSection avatar>
              <AppIcon name="mdi-content-copy" />
            </ListItemSection>

            <ListItemSection>
              <ListItemLabel>
                Copy as markdown (include descendants)
              </ListItemLabel>
            </ListItemSection>
          </ListItem>

          <ListItem
            clickable
            @click="downloadAsMarkdown({ includeDescendants: false })"
          >
            <ListItemSection avatar>
              <AppIcon name="mdi-download" />
            </ListItemSection>

            <ListItemSection>
              <ListItemLabel>Download as markdown</ListItemLabel>
            </ListItemSection>
          </ListItem>

          <ListItem
            clickable
            @click="downloadAsMarkdown({ includeDescendants: true })"
          >
            <ListItemSection avatar>
              <AppIcon name="mdi-download" />
            </ListItemSection>

            <ListItemSection>
              <ListItemLabel>
                Download as markdown (include descendants)
              </ListItemLabel>
            </ListItemSection>
          </ListItem>
        </div>
      </q-menu>
    </DeepBtn>
  </PanelSection>
</template>

<script setup lang="ts">
import { setClipboardText } from '@stdlib/misc';
import type { Editor } from '@tiptap/vue-3';
import type { PageNote } from 'src/features/canvas/notes/note';
import type { Page } from 'src/features/canvas/page';
import AppIcon from 'src/shared/components/AppIcon.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import ListItem from 'src/shared/components/list/ListItem.vue';
import ListItemLabel from 'src/shared/components/list/ListItemLabel.vue';
import ListItemSection from 'src/shared/components/list/ListItemSection.vue';
import { saveMarkdownFile } from 'src/shared/utils/file-picker';
import { $quasar } from 'src/shared/utils/helpers';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError } from 'src/shared/utils/misc';
import TurndownService from 'turndown';
import type { Ref } from 'vue';

import PanelSection from '../PanelSection.vue';

const page = injectStrict<Ref<Page>>('page');

function notesToMarkdown(
  notes: PageNote[],
  params: {
    includeDescendants: boolean;
  },
) {
  let markdown = '';

  for (const [noteIndex, note] of notes.entries()) {
    if (noteIndex > 0) {
      markdown += '\n\n---\n\n';
    }

    markdown += noteToMarkdown(note, params);
  }

  return markdown;
}

function noteToMarkdown(
  note: PageNote,
  params: {
    includeDescendants: boolean;
  },
) {
  let markdown = '';

  let hasPrevSection = false;

  if (note.react.collab.head.enabled && note.react.head.editor != null) {
    markdown += editorToMarkdown(note.react.head.editor);

    hasPrevSection = true;
  }

  if (note.react.collab.body.enabled && note.react.body.editor != null) {
    if (hasPrevSection) {
      markdown += '\n\n---\n\n';
    }

    markdown += editorToMarkdown(note.react.body.editor);

    hasPrevSection = true;
  }

  if (params.includeDescendants) {
    for (const childNote of note.react.notes) {
      if (hasPrevSection) {
        markdown += '\n\n---\n\n';
      }

      markdown += noteToMarkdown(childNote, {
        includeDescendants: params.includeDescendants,
      });

      hasPrevSection = true;
    }
  }

  return markdown;
}

function editorToMarkdown(editor: Editor) {
  // Prepare HTML

  const parser = new DOMParser();
  const parsedDoc = parser.parseFromString(editor.getHTML(), 'text/html');

  const divs = parsedDoc.querySelectorAll('li > div');

  for (let i = divs.length - 1; i >= 0; i--) {
    divs[i].outerHTML = divs[i].innerHTML;
  }

  const paragraphs = parsedDoc.querySelectorAll('li > p');

  for (let i = paragraphs.length - 1; i >= 0; i--) {
    paragraphs[i].outerHTML = paragraphs[i].innerHTML;
  }

  // Convert to markdown

  const turndownService = new TurndownService({
    codeBlockStyle: 'fenced',
    emDelimiter: '*',
    headingStyle: 'atx',
    hr: '---',
  });

  turndownService.addRule('strikethrough', {
    filter: ['s'],
    replacement: (content) => `~~${content}~~`,
  });
  turndownService.addRule('math-block', {
    filter: (node) => node.nodeName.toLowerCase() === 'math-block',
    replacement: (content) => `\n\n$$\n${content}\n$$\n\n`,
  });
  turndownService.addRule('inline-block', {
    filter: (node) => node.nodeName.toLowerCase() === 'inline-math',
    replacement: (content) => `$${content}$`,
  });
  turndownService.keep(['u', 'sub', 'sup', 'table', 'iframe']);

  return turndownService.turndown(parsedDoc.body.innerHTML);
}

async function copyAsMarkdown(params: { includeDescendants: boolean }) {
  await setClipboardText(
    notesToMarkdown(page.value.selection.notes, {
      includeDescendants: params.includeDescendants,
    }),
  );

  $quasar().notify({
    message: 'Copied as markdown.',
    type: 'positive',
  });
}

async function downloadAsMarkdown(params: { includeDescendants: boolean }) {
  try {
    const blob = new Blob(
      [
        notesToMarkdown(page.value.selection.notes, {
          includeDescendants: params.includeDescendants,
        }),
      ],
      {
        type: 'text/plain;charset=utf-8',
      },
    );

    await saveMarkdownFile(blob, 'DeepNotes-note.md');

    $quasar().notify({
      message: 'Downloaded as markdown.',
      type: 'positive',
    });
  } catch (error) {
    handleError(error);
  }
}
</script>
