import { pluralS } from '@stdlib/misc';
import { trpcClient } from 'src/core/trpc';
import { $quasar } from 'src/shared/utils/helpers';
import { handleError } from 'src/shared/utils/misc';

export async function addFavoritePages(pageIds: string[]) {
  try {
    await trpcClient.users.pages.addFavoritePages.mutate({
      pageIds: pageIds,
    });

    $quasar().notify({
      message: `Page${pluralS(pageIds.length)} added to favorites.`,
      color: 'positive',
    });
  } catch (error) {
    handleError(error);
  }
}
