import type { KeyPair, SymmetricKeyring } from '@stdlib/crypto';
import { appRuntime } from 'src/code/app-runtime-state';
import type { RealtimeClient } from 'src/code/areas/realtime/client';
import { userSession } from 'src/code/user-session';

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
  personalGroupId: string;
  userId: string;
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
});
