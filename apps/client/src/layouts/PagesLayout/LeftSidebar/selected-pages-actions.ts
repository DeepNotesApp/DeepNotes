// Bulk actions on the pages the user collected in "Selected pages"
import { pluralS } from '@stdlib/misc';
import type { QNotifyUpdateOptions } from 'quasar';
import { deletePage } from 'src/code/areas/api-interface/pages/deletion/delete';
import { deletePagePermanently } from 'src/code/areas/api-interface/pages/deletion/delete-permanently';
import { movePage } from 'src/code/areas/api-interface/pages/move';
import { $quasar } from 'src/code/helpers';
import type { Pages } from 'src/code/pages/pages';
import { asyncDialog, handleError } from 'src/code/utils/misc';
import DeletionDialog from 'src/components/DeletionDialog.vue';

import MovePageDialog from '../RightSidebar/PageProperties/MovePageDialog.vue';

// The ids come from the caller: they depend on the realtime context of a component
export async function movePages(pages: Pages, selectedPageIds: string[]) {
  try {
    const movePageParams: Parameters<typeof movePage>[0] = await asyncDialog({
      component: MovePageDialog,

      componentProps: {
        groupId: pages.react.page.react.groupId,
      },
    });

    const notif = $quasar().notify({
      group: false,
      timeout: 0,
      message: 'Moving pages...',
    });

    const _selectedPageIds = selectedPageIds.slice();

    let numSuccess = 0;
    let numFailed = 0;

    for (const [index, pageId] of _selectedPageIds.entries()) {
      try {
        notif({
          caption: `${index} of ${_selectedPageIds.length}`,
        });

        await movePage({
          ...movePageParams,

          pageId,
        });

        numSuccess++;
      } catch (error) {
        numFailed++;
      }
    }

    let notifUpdateOptions: QNotifyUpdateOptions = {
      timeout: undefined,
      caption: undefined,
    };

    if (numFailed === 0) {
      notifUpdateOptions = {
        ...notifUpdateOptions,
        message: `Page${pluralS(numSuccess)} moved successfully.`,
        color: 'positive',
      };
    } else {
      notifUpdateOptions = {
        ...notifUpdateOptions,
        message: `${numSuccess > 0 ? numSuccess : 'No'} page${
          numSuccess === 1 ? ' was' : 's were'
        } moved successfully.<br/>Failed to move ${numFailed} page${pluralS(
          numFailed,
        )}.`,
        color: 'negative',
        html: true,
      };
    }

    notif(notifUpdateOptions);
  } catch (error) {
    handleError(error);
  }
}

export async function deletePages(selectedPageIds: string[]) {
  try {
    const { deletePermanently } = await asyncDialog({
      component: DeletionDialog,
      componentProps: { subject: 'pages' },
    });

    const notif = $quasar().notify({
      group: false,
      timeout: 0,
      message: 'Deleting pages...',
    });

    let numSuccess = 0;
    let numFailed = 0;

    for (const [index, pageId] of selectedPageIds.entries()) {
      try {
        notif({
          caption: `${index} of ${selectedPageIds.length}`,
        });

        if (deletePermanently) {
          await deletePagePermanently(pageId);
        } else {
          await deletePage(pageId);
        }

        numSuccess++;
      } catch (error) {
        numFailed++;
      }
    }

    let notifUpdateOptions: QNotifyUpdateOptions = {
      timeout: undefined,
      caption: undefined,
    };

    if (numFailed === 0) {
      notifUpdateOptions = {
        ...notifUpdateOptions,
        message: `Page${pluralS(numSuccess)} deleted successfully.`,
        color: 'positive',
      };
    } else {
      notifUpdateOptions = {
        ...notifUpdateOptions,
        message: `${numSuccess > 0 ? numSuccess : 'No'} page${
          numSuccess === 1 ? ' was' : 's were'
        } deleted successfully.<br/>Failed to delete ${numFailed} page${pluralS(
          numFailed,
        )}.`,
        color: 'negative',
        html: true,
      };
    }

    notif(notifUpdateOptions);
  } catch (error) {
    handleError(error);
  }
}
