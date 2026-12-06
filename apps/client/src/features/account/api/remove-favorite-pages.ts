import { pluralS } from '@stdlib/misc';
import { $quasar } from 'src/core/helpers';
import { trpcClient } from 'src/core/trpc';
import { handleError } from 'src/shared/utils/misc';

export async function removeFavoritePages(pageIds: string[]) {
  try {
    await trpcClient.users.pages.removeFavoritePages.mutate({
      pageIds: pageIds,
    });

    $quasar().notify({
      message: `Page${pluralS(pageIds.length)} removed from favorites.`,
      color: 'negative',
    });
  } catch (error) {
    handleError(error);
  }
}
