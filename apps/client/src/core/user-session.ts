import type { KeyPair, SymmetricKeyring } from '@stdlib/crypto';

/**
 * The keys of the signed-in user, set when the session is restored (see
 * `areas/auth/refresh.ts`). Nothing here exists while signed out.
 */
export interface UserSession {
  keyPair: KeyPair;
  symmetricKeyring: SymmetricKeyring;
  personalGroupId: string;
}

export const userSession = {} as UserSession;
