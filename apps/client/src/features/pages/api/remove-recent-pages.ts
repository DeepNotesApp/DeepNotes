import { clientServices } from 'src/core/services';
import { trpcClient } from 'src/core/trpc';
import type { Pages } from 'src/features/pages/pages';
import { handleError } from 'src/shared/utils/misc';

const services = clientServices();

export async function removeRecentPages(pages: Pages, pageIds: string[]) {
  try {
    await trpcClient.users.pages.removeRecentPages.mutate({
      pageIds: pageIds,
    });

    pages.recents.set(
      pages.recents.ids.filter(
        (pageId) =>
          !pageIds.includes(pageId) &&
          services.realtime.globalCtx.hget('page', pageId, 'exists'),
      ),
    );
  } catch (error) {
    handleError(error);
  }
}
