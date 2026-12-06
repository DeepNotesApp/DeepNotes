import { pull } from 'lodash';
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
