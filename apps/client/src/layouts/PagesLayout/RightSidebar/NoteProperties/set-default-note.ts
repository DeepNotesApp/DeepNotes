import { pack } from 'msgpackr';
import { $quasar } from 'src/code/helpers';
import type { PageNote } from 'src/code/pages/page/notes/note';
import type { Pages } from 'src/code/pages/pages';
import { authStore } from 'src/code/stores';
import { trpcClient } from 'src/code/trpc';
import { userSession } from 'src/code/user-session';
import { handleError } from 'src/code/utils/misc';

// Saves the active note as the user's default style for new notes
export async function setAsDefault(pages: Pages) {
  try {
    const serialObject = pages.serialization.serialize({
      notes: [pages.react.page.activeElem.react.value as PageNote],
      arrows: [],
    });

    pages.defaultNote = serialObject;

    await trpcClient.users.pages.setEncryptedDefaultNote.mutate(
      userSession.symmetricKeyring.encrypt(pack(serialObject), {
        padding: true,
        associatedData: {
          context: 'UserDefaultNote',
          userId: authStore().userId,
        },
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
