import type { KeyPair, SymmetricKeyring } from '@stdlib/crypto';

/** The keys of the signed-in user. */
export interface UserKeys {
  keyPair: KeyPair;
  symmetricKeyring: SymmetricKeyring;
  personalGroupId: string;
}

let keys: UserKeys | undefined;

function unlocked(): UserKeys {
  if (keys == null) {
    throw new Error("The user's keys are not unlocked.");
  }

  return keys;
}

/**
 * Set when the session is restored (see `features/auth/refresh.ts`). Reading a
 * key while signed out is a mistake, and says so. A visitor simply has no
 * personal group.
 */
export const userSession = {
  get isUnlocked() {
    return keys != null;
  },

  unlock(userKeys: UserKeys) {
    keys = userKeys;
  },

  get keyPair() {
    return unlocked().keyPair;
  },
  get symmetricKeyring() {
    return unlocked().symmetricKeyring;
  },
  get personalGroupId() {
    return keys?.personalGroupId;
  },
};
