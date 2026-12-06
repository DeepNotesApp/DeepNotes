// Bulk actions on the pages the user collected in "Selected pages"
import { deletePage } from 'src/code/areas/api-interface/pages/deletion/delete';
import { deletePagePermanently } from 'src/code/areas/api-interface/pages/deletion/delete-permanently';
import { movePage } from 'src/code/areas/api-interface/pages/move';
import { $quasar } from 'src/code/helpers';
import type { Pages } from 'src/code/pages/pages';
import { runBulkAction } from 'src/code/utils/bulk-action';
import { asyncDialog, handleError } from 'src/code/utils/misc';
import DeletionDialog from 'src/components/DeletionDialog.vue';

import MovePageDialog from '../RightSidebar/PageProperties/MovePageDialog.vue';

// The ids come from the caller: they depend on the realtime context of a component
export async function movePages(
  pages: Pages,
  selectedPageIds: string[],
  options?: { groupId?: string },
) {
  try {
    const movePageParams: Parameters<typeof movePage>[0] = await asyncDialog({
      component: MovePageDialog,

      componentProps: {
        groupId: options?.groupId ?? pages.react.page.react.groupId,
      },
    });

    await runBulkAction(
      selectedPageIds.slice(),
      (pageId) => movePage({ ...movePageParams, pageId }),
      {
        noun: 'page',
        verb: 'move',
        past: 'moved',
        progress: 'Moving pages...',
      },
      $quasar().notify,
    );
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

    await runBulkAction(
      selectedPageIds.slice(),
      (pageId) =>
        deletePermanently ? deletePagePermanently(pageId) : deletePage(pageId),
      {
        noun: 'page',
        verb: 'delete',
        past: 'deleted',
        progress: 'Deleting pages...',
      },
      $quasar().notify,
    );
  } catch (error) {
    handleError(error);
  }
}
