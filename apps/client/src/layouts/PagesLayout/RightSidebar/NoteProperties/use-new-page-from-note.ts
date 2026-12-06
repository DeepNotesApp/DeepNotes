import { splitStr } from '@stdlib/misc';
import { appRuntime } from 'src/code/app-runtime-state';
import { createPage } from 'src/code/areas/api-interface/pages/create';
import type { PageNote } from 'src/code/pages/page/notes/note';
import type { Page } from 'src/code/pages/page/page';
import type { Ref } from 'vue';

import NewPageDialog from './NewPageDialog.vue';

// Creating a page through the selected note(s): the quick way (the note's text
// is the title) and the dialog. `changeProp` applies a change to every
// selected note inside one transaction.
export function useNewPageFromNote(
  page: Ref<Page>,
  changeProp: (value: any, func: (note: PageNote, value: any) => void) => void,
) {
  function getInitialPageTitle() {
    let initialPageTitle = splitStr(getSelection()?.toString() ?? '', '\n')[0];

    if (initialPageTitle === '') {
      const activeElem = appRuntime.pages.react.page.activeElem.react.value;

      if (activeElem?.type !== 'note') {
        return '';
      }

      const editorElems = activeElem.getElems('ProseMirror');

      for (const editorElem of editorElems) {
        initialPageTitle = splitStr(editorElem.innerText, '\n')[0];

        if (initialPageTitle !== '') {
          break;
        }
      }
    }

    return initialPageTitle;
  }

  async function createNewPageQuick() {
    const initialPageTitle = getInitialPageTitle();

    if (initialPageTitle === '') {
      $quasar().notify({
        html: true,
        message:
          'Cannot create a page from an empty note.<br/>Please write something in it first.',
        color: 'negative',
      });
      return;
    }

    const response = await createPage({
      parentPageId: page.value.id,
      destGroupId: page.value.react.groupId,

      pageRelativeTitle: initialPageTitle,
    });

    changeProp(`/pages/${response.pageId}`, (selectedNote, url) => {
      selectedNote.react.collab.link = url;
    });

    await appRuntime.pages.goToPage(response.pageId, { fromParent: true });

    $quasar().notify({
      message:
        'Page created successfully.' +
        (response.numFreePages != null
          ? ` (${response.numFreePages + 1}/50)`
          : ''),
      type: 'positive',
    });

    if (appRuntime.pages.react.tutorialStep === 4) {
      appRuntime.pages.react.tutorialStep++;
    }
  }

  function showNewPageDialog() {
    $quasar()
      .dialog({
        component: NewPageDialog,

        componentProps: {
          initialPageTitle: getInitialPageTitle(),
        },
      })
      .onOk((url) => {
        changeProp(url, (selectedNote, url) => {
          selectedNote.react.collab.link = url;
        });

        if (appRuntime.pages.react.tutorialStep === 4) {
          appRuntime.pages.react.tutorialStep++;
        }
      });
  }

  return { createNewPageQuick, showNewPageDialog };
}
