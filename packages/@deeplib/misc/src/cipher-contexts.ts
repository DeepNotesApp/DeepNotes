/**
 * What each piece of encrypted data is bound to: its kind (the context) and
 * whose it is. It goes into the cipher as associated data, so it is part of the
 * stored data: a name here may never change, and neither may the order of the
 * ids (the associated data is JSON, and key order is part of it).
 *
 * `cipherContext` is the only way to write one, so a missing or wrong id is a
 * type error where it is written, not a decryption that fails in production.
 */
export interface CipherContexts {
  Clipboard: Record<never, never>;

  GroupContentKeyring: { groupId: string };
  GroupContentKeyringPasswordProtection: { groupId: string };
  GroupJoinRequestUserNameForUser: { groupId: string; userId: string };
  GroupName: { groupId: string };
  GroupPrivateKeyring: { groupId: string };
  GroupRehashedPasswordHash: Record<never, never>;

  PageAbsoluteTitle: { pageId: string };
  PageAwarenessUpdate: { pageId: string };
  PageDocUpdate: { pageId: string };
  PageKeyring: { pageId: string };
  PageRelativeTitle: { pageId: string };
  PageSnapshotData: { pageId: string };
  PageSnapshotSymmetricKey: { pageId: string };

  SessionUserPrivateKeyring: { userId: string };
  SessionUserSymmetricKeyring: { userId: string };

  UserAuthenticatorSecret: Record<never, never>;
  UserDefaultArrow: { userId: string };
  UserDefaultNote: { userId: string };
  UserEmail: Record<never, never>;
  UserEncryptedPrivateKeyring: { userId: string };
  UserEncryptedSymmetricKeyring: { userId: string };
  UserName: { userId: string };
  UserNotificationContent: Record<never, never>;
  UserPrivateKeyring: { userId: string };
  UserRecoveryCodes: Record<never, never>;
  UserRehashedLoginHash: Record<never, never>;
  UserSymmetricKeyring: { userId: string };
}

export function cipherContext<K extends keyof CipherContexts>(
  context: K,
  ...ids: keyof CipherContexts[K] extends never ? [] : [CipherContexts[K]]
) {
  return { context, ...ids[0] } as { context: K } & CipherContexts[K];
}
