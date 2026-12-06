import { pluralS } from '@stdlib/misc';
import { $quasar } from 'src/code/helpers';
import { trpcClient } from 'src/code/trpc';
import { handleError } from 'src/code/utils/misc';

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
