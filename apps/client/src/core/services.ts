import type { KeyPair, SymmetricKeyring } from '@stdlib/crypto';
import { appRuntime } from 'src/core/app-runtime-state';
import type { RealtimeClient } from 'src/core/realtime/client';
import { authStore, pagesStore } from 'src/core/stores';
import { userSession } from 'src/core/user-session';
import { GROUP_CONTENT_KEYRING } from 'src/stores/pages';

/**
 * What the code that reads and decrypts shared data needs from the signed-in
 * session. It is passed in, so that code runs against fakes in tests.
 *
 * Read the properties when you need them, not before: they only exist once
 * the user is signed in.
 */
export interface ClientServices {
  realtime: InstanceType<ReturnType<typeof RealtimeClient>>;
  keyPair: KeyPair;
  symmetricKeyring: SymmetricKeyring;
  /** Undefined for a visitor, who has none. */
  personalGroupId: string | undefined;
  userId: string;

  /**
   * A group content keyring that was just unlocked or made, kept so the group
   * does not have to be unlocked again. Handing it over removes it.
   */
  takeGroupContentKeyring(groupId: string): SymmetricKeyring | undefined;
}

/**
 * The live services: the one place that binds the data layer to the running
 * app. Getters, because the values are set at sign-in.
 */
export const clientServices = (): ClientServices => ({
  get realtime() {
    return appRuntime.realtime;
  },
  get keyPair() {
    return userSession.keyPair;
  },
  get symmetricKeyring() {
    return userSession.symmetricKeyring;
  },
  get personalGroupId() {
    return userSession.personalGroupId;
  },
  get userId() {
    return authStore().userId;
  },
  takeGroupContentKeyring(groupId) {
    const key = `${GROUP_CONTENT_KEYRING}:${groupId}`;
    const keyring = pagesStore().dict[key];

    delete pagesStore().dict[key];

    return keyring;
  },
});
