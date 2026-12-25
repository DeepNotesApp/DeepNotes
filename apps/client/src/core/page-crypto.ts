import type { CipherContexts } from '@deeplib/misc';
import { cipherContext } from '@deeplib/misc';
import type { PrivateKey, SymmetricKeyring } from '@stdlib/crypto';
import {
  createSymmetricKeyring,
  DataLayer,
  wrapSymmetricKey,
} from '@stdlib/crypto';

/**
 * What a page's collab channel encrypts and decrypts, and the context each
 * piece is bound to. The contexts are part of the stored data (they are the
 * associated data of the ciphertext), so a name here may never change.
 */

type PageContext = {
  [K in keyof CipherContexts]: CipherContexts[K] extends { pageId: string }
    ? K
    : never;
}[keyof CipherContexts];

const bound = (context: PageContext, pageId: string) => ({
  associatedData: cipherContext(context, { pageId }),
});
const boundPadded = (context: PageContext, pageId: string) => ({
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
    options: (context: PageContext, pageId: string) => object,
    context: PageContext,
  ) =>
    keyring.encrypt(
      oldKeyring.decrypt(encrypted, options(context, pageId)),
      options(context, pageId),
    );

  return {
    keyring,

    encryptedKeyring: keyring.wrapSymmetric(input.groupContentKeyring, {
      associatedData: cipherContext('PageKeyring', { pageId }),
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

/**
 * What a new page starts with: a keyring of its own, wrapped by the group's
 * content keyring, and its two titles under it.
 */
export function sealNewPage(input: {
  pageId: string;
  groupContentKeyring: SymmetricKeyring;
  relativeTitle: Uint8Array;
  absoluteTitle: Uint8Array;
}) {
  const { pageId } = input;
  const keyring = createSymmetricKeyring();

  return {
    keyring,

    encryptedKeyring: keyring.wrapSymmetric(input.groupContentKeyring, {
      associatedData: cipherContext('PageKeyring', { pageId }),
    }).wrappedValue,
    encryptedRelativeTitle: encryptPageTitle(
      keyring,
      pageId,
      'relative',
      input.relativeTitle,
    ),
    encryptedAbsoluteTitle: encryptPageTitle(
      keyring,
      pageId,
      'absolute',
      input.absoluteTitle,
    ),
  };
}

/** What the server holds of a page that is being moved to another group. */
export interface PageToMove {
  encryptedRelativeTitle: Uint8Array;
  encryptedAbsoluteTitle: Uint8Array;
  encryptedUpdates: Uint8Array[];
  encryptedSnapshots: Record<
    string,
    { encryptedSymmetricKey: Uint8Array; encryptedData: Uint8Array }
  >;
}

/**
 * The page for another group: a new keyring (the old one is not carried over,
 * so the old group's members cannot read it), and everything re-encrypted under
 * it. The updates are merged into one; `mergeUpdates` does that (it knows the
 * document), and an update that cannot be opened is reported and left out
 * rather than losing the page.
 */
export function movePageCrypto(input: {
  pageId: string;
  oldKeyring: SymmetricKeyring;
  destGroupContentKeyring: SymmetricKeyring;
  page: PageToMove;
  mergeUpdates: (updates: Uint8Array[]) => Uint8Array;
  onUpdateError?: (error: unknown) => void;
}) {
  const { pageId, oldKeyring, page } = input;

  const sealed = sealNewPage({
    pageId,
    groupContentKeyring: input.destGroupContentKeyring,
    relativeTitle: decryptPageTitle(
      oldKeyring,
      pageId,
      'relative',
      page.encryptedRelativeTitle,
    ),
    absoluteTitle: decryptPageTitle(
      oldKeyring,
      pageId,
      'absolute',
      page.encryptedAbsoluteTitle,
    ),
  });

  const updates: Uint8Array[] = [];

  for (const encrypted of page.encryptedUpdates) {
    try {
      updates.push(decryptDocUpdate(oldKeyring, pageId, encrypted));
    } catch (error) {
      input.onUpdateError?.(error);
    }
  }

  return {
    ...sealed,

    encryptedUpdate: encryptDocUpdate(
      sealed.keyring,
      pageId,
      input.mergeUpdates(updates),
    ),

    encryptedSnapshots: Object.fromEntries(
      Object.entries(page.encryptedSnapshots).map(([id, snapshot]) => [
        id,
        createSnapshot({
          pageId,
          pageKeyring: sealed.keyring,
          document: openSnapshot({ pageId, pageKeyring: oldKeyring, snapshot }),
        }),
      ]),
    ),
  };
}

/** The document of a snapshot. */
export function openSnapshot(input: {
  pageId: string;
  pageKeyring: SymmetricKeyring;
  snapshot: { encryptedSymmetricKey: Uint8Array; encryptedData: Uint8Array };
}) {
  const key = wrapSymmetricKey(
    input.pageKeyring.decrypt(
      input.snapshot.encryptedSymmetricKey,
      bound('PageSnapshotSymmetricKey', input.pageId),
    ),
  );

  return key.decrypt(
    input.snapshot.encryptedData,
    boundPadded('PageSnapshotData', input.pageId),
  );
}

/** The page keyring as the server stores it: wrapped by the group's content keyring. */
export const unwrapPageKeyring = (
  encrypted: SymmetricKeyring,
  groupContentKeyring: SymmetricKeyring,
  pageId: string,
) =>
  encrypted.unwrapSymmetric(groupContentKeyring, {
    associatedData: cipherContext('PageKeyring', { pageId }),
  });

/**
 * A page keyring that the server sealed to the group's public key. Accounts
 * made by an older version had their first page's stored unwrapped, and the
 * server, which has no content keyring, can only lock it this way
 * (`sealReadablePageKeyrings`). The page's next key rotation, or the group's,
 * wraps it like any other.
 */
export const unsealPageKeyring = (
  sealed: SymmetricKeyring,
  groupPrivateKeyring: PrivateKey,
) => sealed.unwrapAsymmetric(groupPrivateKeyring);

/**
 * The same page keyring, wrapped by another content keyring of the group,
 * however it was stored: wrapped by the old one, sealed or unwrapped.
 */
export const rewrapPageKeyring = (input: {
  encrypted: SymmetricKeyring;
  oldGroupContentKeyring: SymmetricKeyring;
  oldGroupPrivateKeyring: PrivateKey;
  newGroupContentKeyring: SymmetricKeyring;
  pageId: string;
}) =>
  openStoredPageKeyring(input).wrapSymmetric(input.newGroupContentKeyring, {
    associatedData: cipherContext('PageKeyring', { pageId: input.pageId }),
  });

function openStoredPageKeyring(input: {
  encrypted: SymmetricKeyring;
  oldGroupContentKeyring: SymmetricKeyring;
  oldGroupPrivateKeyring: PrivateKey;
  pageId: string;
}) {
  switch (input.encrypted.topLayer) {
    case DataLayer.Raw:
      return input.encrypted;
    case DataLayer.Asymmetric:
      return unsealPageKeyring(input.encrypted, input.oldGroupPrivateKeyring);
    default:
      return unwrapPageKeyring(
        input.encrypted,
        input.oldGroupContentKeyring,
        input.pageId,
      );
  }
}

/** The two titles of a page: how it is named from the page itself, and from its parent. */
export type PageTitleKind = 'absolute' | 'relative';

const titleContext = (kind: PageTitleKind) =>
  kind === 'absolute' ? 'PageAbsoluteTitle' : 'PageRelativeTitle';

export const encryptPageTitle = (
  keyring: SymmetricKeyring,
  pageId: string,
  kind: PageTitleKind,
  title: Uint8Array,
) => keyring.encrypt(title, boundPadded(titleContext(kind), pageId));

export const decryptPageTitle = (
  keyring: SymmetricKeyring,
  pageId: string,
  kind: PageTitleKind,
  encrypted: Uint8Array,
) => keyring.decrypt(encrypted, boundPadded(titleContext(kind), pageId));
