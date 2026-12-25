import { pluralS } from '@stdlib/misc';
import { trpcClient } from 'src/core/trpc';
import { showToast } from 'src/shared/ui/toast';
import { handleError } from 'src/shared/utils/misc';

export async function addFavoritePages(pageIds: string[]) {
  try {
    await trpcClient.users.pages.addFavoritePages.mutate({
      pageIds: pageIds,
    });

    showToast({
      message: `Page${pluralS(pageIds.length)} added to favorites.`,
      type: 'positive',
    });
  } catch (error) {
    handleError(error);
  }
}
