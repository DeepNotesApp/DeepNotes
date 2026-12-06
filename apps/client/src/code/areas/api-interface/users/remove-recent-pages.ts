import { pull } from 'lodash';
import type { Pages } from 'src/code/pages/pages';
import { clientServices } from 'src/code/services';
import { trpcClient } from 'src/code/trpc';
import { handleError } from 'src/code/utils/misc';

const services = clientServices();

export async function removeRecentPages(pages: Pages, pageIds: string[]) {
  try {
    await trpcClient.users.pages.removeRecentPages.mutate({
      pageIds: pageIds,
    });

    pages.recentPageIdsKeepOverride = true;
    pages.react.recentPageIdsOverride = pages.react.recentPageIds
      .filter((pageId) =>
        services.realtime.globalCtx.hget('page', pageId, 'exists'),
      )
      .slice();
    pull(pages.react.recentPageIdsOverride, ...pageIds);
  } catch (error) {
    handleError(error);
  }
}
