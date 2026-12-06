import { createSymmetricKeyring, wrapSymmetricKey } from '@stdlib/crypto';
import sodium from 'libsodium-wrappers-sumo';
import { beforeAll, describe, expect, it } from 'vitest';

import {
  createSnapshot,
  decryptAwareness,
  decryptDocUpdate,
  encryptAwareness,
  encryptDocUpdate,
  rotatePageKey,
} from '../src/features/canvas/collab/page-crypto';

const bytes = (...values: number[]) => new Uint8Array(values);

beforeAll(async () => {
  await sodium.ready;
});

describe('a page update and awareness, encrypted', () => {
  it('open with the page keyring and the same page', () => {
    const keyring = createSymmetricKeyring();

    const encrypted = encryptDocUpdate(keyring, 'p1', bytes(1, 2, 3));

    expect(decryptDocUpdate(keyring, 'p1', encrypted)).toEqual(bytes(1, 2, 3));
  });

  it('are bound to their page and to what they are', () => {
    const keyring = createSymmetricKeyring();
    const update = encryptDocUpdate(keyring, 'p1', bytes(1));
    const awareness = encryptAwareness(keyring, 'p1', bytes(1));

    expect(() => decryptDocUpdate(keyring, 'p2', update)).toThrow();
    expect(() => decryptAwareness(keyring, 'p1', update)).toThrow();
    expect(() => decryptDocUpdate(keyring, 'p1', awareness)).toThrow();
    expect(decryptAwareness(keyring, 'p1', awareness)).toEqual(bytes(1));
  });
});

describe('rotating the page key', () => {
  function setup() {
    const groupContentKeyring = createSymmetricKeyring();
    const pageKeyring = createSymmetricKeyring();

    const snapshotKey = wrapSymmetricKey();

    const request = {
      encryptedRelativeTitle: pageKeyring.encrypt(bytes(1), {
        padding: true,
        associatedData: { context: 'PageRelativeTitle', pageId: 'p1' },
      }),
      encryptedAbsoluteTitle: pageKeyring.encrypt(bytes(2), {
        padding: true,
        associatedData: { context: 'PageAbsoluteTitle', pageId: 'p1' },
      }),
      encryptedSnapshotSymmetricKeys: new Map([
        [
          's1',
          pageKeyring.encrypt(snapshotKey.value, {
            associatedData: {
              context: 'PageSnapshotSymmetricKey',
              pageId: 'p1',
            },
          }),
        ],
      ]),
    };

    return {
      groupContentKeyring,
      pageKeyring,
      snapshotKey,
      request,
      rotated: rotatePageKey({
        pageId: 'p1',
        pageKeyring,
        groupContentKeyring,
        request,
      }),
    };
  }

  it('makes a new top key and keeps the old ones, so older data still opens', () => {
    const { pageKeyring, rotated } = setup();

    expect(rotated.keyring.keys).toHaveLength(pageKeyring.keys.length + 1);
    expect(rotated.keyring.topKey.value).not.toEqual(pageKeyring.topKey.value);

    const old = encryptDocUpdate(pageKeyring, 'p1', bytes(7));

    expect(decryptDocUpdate(rotated.keyring, 'p1', old)).toEqual(bytes(7));
  });

  it('wraps the keyring for the group, which opens it with the page as context', () => {
    const { groupContentKeyring, rotated } = setup();

    const opened = createSymmetricKeyring(
      rotated.encryptedKeyring,
    ).unwrapSymmetric(groupContentKeyring, {
      associatedData: { context: 'PageKeyring', pageId: 'p1' },
    });

    expect(opened.topKey.value).toEqual(rotated.keyring.topKey.value);

    expect(() =>
      createSymmetricKeyring(rotated.encryptedKeyring).unwrapSymmetric(
        groupContentKeyring,
        { associatedData: { context: 'PageKeyring', pageId: 'p2' } },
      ),
    ).toThrow();
  });

  it('re-encrypts the titles and the snapshot keys under the new key, each in its own context', () => {
    const { rotated, snapshotKey } = setup();

    const newTopOnly = createSymmetricKeyring(rotated.keyring.topKey.value);

    expect(
      newTopOnly.decrypt(rotated.encryptedRelativeTitle, {
        padding: true,
        associatedData: { context: 'PageRelativeTitle', pageId: 'p1' },
      }),
    ).toEqual(bytes(1));

    expect(
      newTopOnly.decrypt(rotated.encryptedAbsoluteTitle, {
        padding: true,
        associatedData: { context: 'PageAbsoluteTitle', pageId: 'p1' },
      }),
    ).toEqual(bytes(2));

    expect([...rotated.encryptedSnapshotSymmetricKeys.keys()]).toEqual(['s1']);
    expect(
      newTopOnly.decrypt(rotated.encryptedSnapshotSymmetricKeys.get('s1')!, {
        associatedData: {
          context: 'PageSnapshotSymmetricKey',
          pageId: 'p1',
        },
      }),
    ).toEqual(snapshotKey.value);
  });

  it('refuses titles meant for another page', () => {
    const { groupContentKeyring, pageKeyring, request } = setup();

    expect(() =>
      rotatePageKey({
        pageId: 'p2',
        pageKeyring,
        groupContentKeyring,
        request,
      }),
    ).toThrow();
  });
});

describe('a snapshot', () => {
  it('keeps the document under a key of its own, which the page keyring holds', () => {
    const pageKeyring = createSymmetricKeyring();

    const snapshot = createSnapshot({
      pageId: 'p1',
      pageKeyring,
      document: bytes(5, 6, 7),
    });

    const key = pageKeyring.decrypt(snapshot.encryptedSymmetricKey, {
      associatedData: { context: 'PageSnapshotSymmetricKey', pageId: 'p1' },
    });

    expect(
      wrapSymmetricKey(key).decrypt(snapshot.encryptedData, {
        padding: true,
        associatedData: { context: 'PageSnapshotData', pageId: 'p1' },
      }),
    ).toEqual(bytes(5, 6, 7));
  });
});
