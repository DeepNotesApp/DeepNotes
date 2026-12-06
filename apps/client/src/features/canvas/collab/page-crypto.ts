import type { SymmetricKeyring } from '@stdlib/crypto';
import { wrapSymmetricKey } from '@stdlib/crypto';

/**
 * What a page's collab channel encrypts and decrypts, and the context each
 * piece is bound to. The contexts are part of the stored data (they are the
 * associated data of the ciphertext), so a name here may never change.
 */

const bound = (context: string, pageId: string) => ({
  associatedData: { context, pageId },
});
const boundPadded = (context: string, pageId: string) => ({
  padding: true,
  ...bound(context, pageId),
});

export const encryptDocUpdate = (
  keyring: SymmetricKeyring,
  pageId: string,
  update: Uint8Array,
) => keyring.encrypt(update, boundPadded('PageDocUpdate', pageId));

export const decryptDocUpdate = (
  keyring: SymmetricKeyring,
  pageId: string,
  encrypted: Uint8Array,
) => keyring.decrypt(encrypted, boundPadded('PageDocUpdate', pageId));

export const encryptAwareness = (
  keyring: SymmetricKeyring,
  pageId: string,
  update: Uint8Array,
) => keyring.encrypt(update, boundPadded('PageAwarenessUpdate', pageId));

export const decryptAwareness = (
  keyring: SymmetricKeyring,
  pageId: string,
  encrypted: Uint8Array,
) => keyring.decrypt(encrypted, boundPadded('PageAwarenessUpdate', pageId));

/** What the server sends when the page key is due for rotation. */
export interface KeyRotationRequest {
  encryptedRelativeTitle: Uint8Array;
  encryptedAbsoluteTitle: Uint8Array;
  encryptedSnapshotSymmetricKeys: Map<string, Uint8Array>;
}

/**
 * A new top key for the page, and everything the server holds under the old
 * one, re-encrypted under it: the keyring itself (wrapped by the group's), the
 * two titles and the key of each snapshot. The old keys stay in the keyring.
 */
export function rotatePageKey(input: {
  pageId: string;
  pageKeyring: SymmetricKeyring;
  groupContentKeyring: SymmetricKeyring;
  request: KeyRotationRequest;
}) {
  const { pageId, pageKeyring: oldKeyring, request } = input;

  const keyring = oldKeyring.addKey();

  const reencrypt = (
    encrypted: Uint8Array,
    options: (context: string, pageId: string) => object,
    context: string,
  ) =>
    keyring.encrypt(
      oldKeyring.decrypt(encrypted, options(context, pageId)),
      options(context, pageId),
    );

  return {
    keyring,

    encryptedKeyring: keyring.wrapSymmetric(input.groupContentKeyring, {
      associatedData: { context: 'PageKeyring', pageId },
    }).wrappedValue,

    encryptedRelativeTitle: reencrypt(
      request.encryptedRelativeTitle,
      boundPadded,
      'PageRelativeTitle',
    ),
    encryptedAbsoluteTitle: reencrypt(
      request.encryptedAbsoluteTitle,
      boundPadded,
      'PageAbsoluteTitle',
    ),

    encryptedSnapshotSymmetricKeys: new Map(
      [...request.encryptedSnapshotSymmetricKeys].map(([id, key]) => [
        id,
        reencrypt(key, bound, 'PageSnapshotSymmetricKey'),
      ]),
    ),
  };
}

/**
 * A snapshot of the page: the whole document under a key of its own, which
 * the page keyring keeps (so it can be rotated without touching the data).
 */
export function createSnapshot(input: {
  pageId: string;
  pageKeyring: SymmetricKeyring;
  document: Uint8Array;
}) {
  const key = wrapSymmetricKey();

  return {
    encryptedSymmetricKey: input.pageKeyring.encrypt(
      key.value,
      bound('PageSnapshotSymmetricKey', input.pageId),
    ),
    encryptedData: key.encrypt(
      input.document,
      boundPadded('PageSnapshotData', input.pageId),
    ),
  };
}
