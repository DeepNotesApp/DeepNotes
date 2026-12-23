import { cipherContext } from '@deeplib/misc';
import { bytesToText, textToBytes } from '@stdlib/misc';
import { createSmartComputed } from '@stdlib/vue';
import { once } from 'lodash';
import { clientServices } from 'src/core/services';
import { authStore } from 'src/core/stores';
import type { Ref } from 'vue';

const services = clientServices();

/**
 * The user's default display name for groups. Empty until the user first
 * creates or joins a group (or sets it in the settings).
 */
export const selfUserName = once(() =>
  createSmartComputed({
    initialValue: '',
    get: async () => {
      const userEncryptedName = await services.realtime.globalCtx.hgetAsync(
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
        services.symmetricKeyring.decrypt(userEncryptedName, {
          padding: true,
          associatedData: cipherContext('UserName', {
            userId: authStore().userId,
          }),
        }),
      );
    },

    set: (value) => {
      services.realtime.hset(
        'user',
        authStore().userId,
        'encrypted-name',
        services.symmetricKeyring.encrypt(textToBytes(value), {
          padding: true,
          associatedData: cipherContext('UserName', {
            userId: authStore().userId,
          }),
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
      (await services.realtime.globalCtx.hgetAsync(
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

/**
 * Fills a name field with the user's saved name, unless they typed one while
 * it was loading.
 */
export async function prefillUserName(field: Ref<string>) {
  const savedName = await selfUserName().getAsync();

  if (field.value === '') {
    field.value = savedName;
  }
}
