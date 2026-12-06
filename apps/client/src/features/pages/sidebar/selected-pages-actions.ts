// Bulk actions on the pages the user collected in "Selected pages"
import { deletePage } from 'src/features/pages/api/deletion/delete';
import { deletePagePermanently } from 'src/features/pages/api/deletion/delete-permanently';
import { movePage } from 'src/features/pages/api/move';
import type { Pages } from 'src/features/pages/pages';
import DeletionDialog from 'src/shared/components/DeletionDialog.vue';
import { runBulkAction } from 'src/shared/utils/bulk-action';
import { $quasar } from 'src/shared/utils/helpers';
import { asyncDialog, handleError } from 'src/shared/utils/misc';

import MovePageDialog from '../properties/MovePageDialog.vue';

// The ids come from the caller: they depend on the realtime context of a component
export async function movePages(
  pages: Pages,
  selectedPageIds: string[],
  options?: { groupId?: string },
) {
  try {
    const groupId = options?.groupId ?? pages.page.groupId;

    if (groupId == null) {
      return;
    }

    const movePageParams: Parameters<typeof movePage>[0] = await asyncDialog({
      component: MovePageDialog,

      componentProps: { groupId },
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
