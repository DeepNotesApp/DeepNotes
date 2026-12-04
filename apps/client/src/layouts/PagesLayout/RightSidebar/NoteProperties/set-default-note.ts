import { pack } from 'msgpackr';
import type { PageNote } from 'src/code/pages/page/notes/note';
import { handleError } from 'src/code/utils/misc';

// Saves the active note as the user's default style for new notes
export async function setAsDefault() {
  try {
    const serialObject = internals.pages.serialization.serialize({
      notes: [internals.pages.react.page.activeElem.react.value as PageNote],
      arrows: [],
    });

    internals.pages.defaultNote = serialObject;

    await trpcClient.users.pages.setEncryptedDefaultNote.mutate(
      internals.symmetricKeyring.encrypt(pack(serialObject), {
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
