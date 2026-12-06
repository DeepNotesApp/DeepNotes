import { cipherContext } from '@deeplib/misc';
import { pack } from 'msgpackr';
import { authStore } from 'src/core/stores';
import { trpcClient } from 'src/core/trpc';
import { userSession } from 'src/core/user-session';
import type { PageNote } from 'src/features/canvas/notes/note';
import type { Pages } from 'src/features/pages/pages';
import { $quasar } from 'src/shared/utils/helpers';
import { handleError } from 'src/shared/utils/misc';

// Saves the active note as the user's default style for new notes
export async function setAsDefault(pages: Pages) {
  try {
    const serialObject = pages.page.serialization.serialize({
      notes: [pages.page.activeElem.value as PageNote],
      arrows: [],
    });

    pages.defaultNote = serialObject;

    await trpcClient.users.pages.setEncryptedDefaultNote.mutate(
      userSession.symmetricKeyring.encrypt(pack(serialObject), {
        padding: true,
        associatedData: cipherContext('UserDefaultNote', {
          userId: authStore().userId,
        }),
      }),
    );

    $quasar().notify({
      message: 'Default note updated.',
      type: 'positive',
    });
  } catch (error: any) {
    handleError(error);
  }
}
