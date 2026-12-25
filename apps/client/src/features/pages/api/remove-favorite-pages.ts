import { pluralS } from '@stdlib/misc';
import { trpcClient } from 'src/core/trpc';
import { showToast } from 'src/shared/ui/toast';
import { handleError } from 'src/shared/utils/misc';

export async function removeFavoritePages(pageIds: string[]) {
  try {
    await trpcClient.users.pages.removeFavoritePages.mutate({
      pageIds: pageIds,
    });

    showToast({
      message: `Page${pluralS(pageIds.length)} removed from favorites.`,
      type: 'negative',
    });
  } catch (error) {
    handleError(error);
  }
}
