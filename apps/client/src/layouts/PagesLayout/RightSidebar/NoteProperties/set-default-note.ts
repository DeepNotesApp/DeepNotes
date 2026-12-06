import { pack } from 'msgpackr';
import { appRuntime } from 'src/code/app-runtime-state';
import type { PageNote } from 'src/code/pages/page/notes/note';
import { userSession } from 'src/code/user-session';
import { handleError } from 'src/code/utils/misc';

// Saves the active note as the user's default style for new notes
export async function setAsDefault() {
  try {
    const serialObject = appRuntime.pages.serialization.serialize({
      notes: [appRuntime.pages.react.page.activeElem.react.value as PageNote],
      arrows: [],
    });

    appRuntime.pages.defaultNote = serialObject;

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
