import { splitStr } from '@stdlib/misc';
import { tutorialStore } from 'src/core/stores';
import type { PageNote } from 'src/features/canvas/notes/note';
import type { Page } from 'src/features/canvas/page';
import { createPage } from 'src/features/pages/api/create';
import { usePages } from 'src/features/pages/use-pages';
import { $quasar } from 'src/shared/utils/helpers';
import type { Ref } from 'vue';

import NewPageDialog from './NewPageDialog.vue';

// Creating a page through the selected note(s): the quick way (the note's text
// is the title) and the dialog. `changeProp` applies a change to every
// selected note inside one transaction.
export function useNewPageFromNote(
  page: Ref<Page>,
  changeProp: (value: any, func: (note: PageNote, value: any) => void) => void,
) {
  const pages = usePages();

  function getInitialPageTitle() {
    let initialPageTitle = splitStr(getSelection()?.toString() ?? '', '\n')[0];

    if (initialPageTitle === '') {
      const activeElem = page.value.activeElem.value;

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

    const groupId = page.value.groupId;

    if (groupId == null) {
      return;
    }

    const response = await createPage({
      parentPageId: page.value.id,
      destGroupId: groupId,

      pageRelativeTitle: initialPageTitle,
    });

    changeProp(`/pages/${response.pageId}`, (selectedNote, url) => {
      selectedNote.react.collab.link = url;
    });

    await pages.goToPage(response.pageId, { fromParent: true });

    $quasar().notify({
      message:
        'Page created successfully.' +
        (response.numFreePages != null
          ? ` (${response.numFreePages + 1}/50)`
          : ''),
      type: 'positive',
    });

    if (tutorialStore().step === 4) {
      tutorialStore().step++;
    }
  }

  function showNewPageDialog() {
    const groupId = page.value.groupId;

    if (groupId == null) {
      return;
    }

    $quasar()
      .dialog({
        component: NewPageDialog,

        componentProps: {
          initialPageTitle: getInitialPageTitle(),
          groupId,
        },
      })
      .onOk((url) => {
        changeProp(url, (selectedNote, url) => {
          selectedNote.react.collab.link = url;
        });

        if (tutorialStore().step === 4) {
          tutorialStore().step++;
        }
      });
  }

  return { createNewPageQuick, showNewPageDialog };
}
