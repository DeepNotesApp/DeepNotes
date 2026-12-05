import { bytesToText, textToBytes } from '@stdlib/misc';
import { createSmartComputed } from '@stdlib/vue';
import { once } from 'lodash';

/**
 * The user's default display name for groups. Empty until the user first
 * creates or joins a group (or sets it in the settings).
 */
export const selfUserName = once(() =>
  createSmartComputed({
    initialValue: '',
    get: async () => {
      const userEncryptedName = await internals.realtime.globalCtx.hgetAsync(
        'user',
        authStore().userId,
        'encrypted-name',
      );

      // The display name is optional: it is only asked for on demand, when
      // the user creates or joins their first group.
      if (userEncryptedName == null || userEncryptedName.length === 0) {
        return '';
      }

      return bytesToText(
        internals.symmetricKeyring.decrypt(userEncryptedName, {
          padding: true,
          associatedData: {
            context: 'UserName',
            userId: authStore().userId,
          },
        }),
      );
    },

    set: (value) => {
      internals.realtime.hset(
        'user',
        authStore().userId,
        'encrypted-name',
        internals.symmetricKeyring.encrypt(textToBytes(value), {
          padding: true,
          associatedData: {
            context: 'UserName',
            userId: authStore().userId,
          },
        }),
      );
    },
  }),
);

/**
 * The user's email address, shown wherever the user is identified outside of
 * a group. Display names are for groups only.
 */
export const selfUserEmail = once(() =>
  createSmartComputed({
    initialValue: '',
    get: async () =>
      (await internals.realtime.globalCtx.hgetAsync(
        'user',
        authStore().userId,
        'email',
      )) ?? '',
  }),
);

/**
 * Remembers the display name just used in a group as the default for the
 * next ones, unless the user already has a default.
 */
export async function rememberSelfUserName(name: string) {
  if (name.trim() === '') {
    return;
  }

  try {
    if ((await selfUserName().getAsync()) !== '') {
      return;
    }

    selfUserName().set(name);
  } catch (error) {
    // Remembering the name is a convenience, never worth failing the action
    // that already succeeded.
    console.error(error);
  }
}

/**
 * Throws if the display name for a group is empty.
 */
export function assertGroupDisplayName(name: string) {
  if (name.trim() === '') {
    throw new Error('Please enter your display name for this group.');
  }
}
