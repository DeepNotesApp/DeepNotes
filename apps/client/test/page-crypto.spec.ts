import { readFileSync, readdirSync, statSync } from 'fs';
import path from 'path';
import {
  createKeyring,
  createPrivateKeyring,
  createSymmetricKeyring,
  DataLayer,
  sealKeyring,
  wrapSymmetricKey,
} from '@stdlib/crypto';
import sodium from 'libsodium-wrappers-sumo';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import {
  createSnapshot,
  decryptAwareness,
  decryptDocUpdate,
  decryptPageTitle,
  encryptAwareness,
  encryptDocUpdate,
  encryptPageTitle,
  movePageCrypto,
  openSnapshot,
  rewrapPageKeyring,
  rotatePageKey,
  sealNewPage,
  unsealPageKeyring,
  unwrapPageKeyring,
} from '../src/core/page-crypto';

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

describe('a new page', () => {
  it('has a keyring only the group can open, and titles bound to their kind and page', () => {
    const group = createSymmetricKeyring();

    const sealed = sealNewPage({
      pageId: 'p1',
      groupContentKeyring: group,
      relativeTitle: bytes(1),
      absoluteTitle: bytes(2),
    });

    const stored = createSymmetricKeyring(sealed.encryptedKeyring);

    // Wrapped: the server, which has no group key, cannot read it
    expect(stored.topLayer).toBe(DataLayer.Symmetric);
    expect(() =>
      unwrapPageKeyring(stored, createSymmetricKeyring(), 'p1'),
    ).toThrow();
    expect(() => unwrapPageKeyring(stored, group, 'p2')).toThrow();

    const keyring = unwrapPageKeyring(stored, group, 'p1');

    expect(
      decryptPageTitle(
        keyring,
        'p1',
        'relative',
        sealed.encryptedRelativeTitle,
      ),
    ).toEqual(bytes(1));
    expect(
      decryptPageTitle(
        keyring,
        'p1',
        'absolute',
        sealed.encryptedAbsoluteTitle,
      ),
    ).toEqual(bytes(2));
    expect(() =>
      decryptPageTitle(
        keyring,
        'p1',
        'absolute',
        sealed.encryptedRelativeTitle,
      ),
    ).toThrow();
  });

  it('keeps a title that was set later', () => {
    const keyring = createSymmetricKeyring();

    expect(
      decryptPageTitle(
        keyring,
        'p1',
        'relative',
        encryptPageTitle(keyring, 'p1', 'relative', bytes(9)),
      ),
    ).toEqual(bytes(9));
  });
});

describe('the page keyring when the group rotates its content key', () => {
  it('is wrapped again by the new key, and the old one no longer opens it', () => {
    const oldGroup = createSymmetricKeyring();
    const newGroup = createSymmetricKeyring();
    const page = createSymmetricKeyring();
    const encrypted = page.wrapSymmetric(oldGroup, {
      associatedData: { context: 'PageKeyring', pageId: 'p1' },
    });

    const rewrapped = rewrapPageKeyring({
      encrypted,
      oldGroupContentKeyring: oldGroup,
      oldGroupPrivateKeyring: createPrivateKeyring(new Uint8Array(32)),
      newGroupContentKeyring: newGroup,
      pageId: 'p1',
    });

    const opened = unwrapPageKeyring(rewrapped, newGroup, 'p1');

    expect(opened.decrypt(page.encrypt(bytes(4)))).toEqual(bytes(4));
    expect(() => unwrapPageKeyring(rewrapped, oldGroup, 'p1')).toThrow();
  });
});

describe('a page keyring stored unwrapped', () => {
  it('is wrapped when the group key changes', () => {
    const newGroup = createSymmetricKeyring();
    const page = createSymmetricKeyring();

    const rewrapped = rewrapPageKeyring({
      encrypted: createSymmetricKeyring(page.wrappedValue),
      oldGroupContentKeyring: createSymmetricKeyring(),
      oldGroupPrivateKeyring: createPrivateKeyring(new Uint8Array(32)),
      newGroupContentKeyring: newGroup,
      pageId: 'p1',
    });

    expect(rewrapped.topLayer).toBe(DataLayer.Symmetric);
    expect(
      unwrapPageKeyring(rewrapped, newGroup, 'p1').decrypt(
        page.encrypt(bytes(4)),
      ),
    ).toEqual(bytes(4));
  });

  it('is wrapped, once the server sealed it, when a key changes', async () => {
    const pair = sodium.crypto_box_keypair();
    const oldGroupPrivateKeyring = createPrivateKeyring(pair.privateKey);
    const newGroup = createSymmetricKeyring();
    const page = createSymmetricKeyring();
    const encrypted = createSymmetricKeyring(
      await sealKeyring(
        page.wrappedValue,
        createKeyring(pair.publicKey).wrappedValue,
      ),
    );

    expect(
      unsealPageKeyring(encrypted, oldGroupPrivateKeyring).content,
    ).toEqual(page.content);

    const rewrapped = rewrapPageKeyring({
      encrypted,
      oldGroupContentKeyring: createSymmetricKeyring(),
      oldGroupPrivateKeyring,
      newGroupContentKeyring: newGroup,
      pageId: 'p1',
    });

    expect(rewrapped.layers).toEqual([DataLayer.Symmetric, DataLayer.Raw]);
    expect(unwrapPageKeyring(rewrapped, newGroup, 'p1').content).toEqual(
      page.content,
    );
  });

  it('is wrapped by the rotation of its own key', () => {
    const group = createSymmetricKeyring();
    const page = createSymmetricKeyring();
    const title = (kind: 'relative' | 'absolute') =>
      encryptPageTitle(page, 'p1', kind, bytes(1));

    const rotated = rotatePageKey({
      pageId: 'p1',
      pageKeyring: page,
      groupContentKeyring: group,
      request: {
        encryptedRelativeTitle: title('relative'),
        encryptedAbsoluteTitle: title('absolute'),
        encryptedSnapshotSymmetricKeys: new Map(),
      },
    });

    const stored = createSymmetricKeyring(rotated.encryptedKeyring);

    expect(stored.topLayer).toBe(DataLayer.Symmetric);
    expect(
      unwrapPageKeyring(stored, group, 'p1').decrypt(page.encrypt(bytes(4))),
    ).toEqual(bytes(4));
  });
});

describe('moving a page to another group', () => {
  const merge = (updates: Uint8Array[]) =>
    Uint8Array.from(updates.flatMap((u) => [...u]));

  function setup() {
    const oldKeyring = createSymmetricKeyring();
    const snapshot = createSnapshot({
      pageId: 'p1',
      pageKeyring: oldKeyring,
      document: bytes(7, 7),
    });

    const page = {
      encryptedRelativeTitle: encryptPageTitle(
        oldKeyring,
        'p1',
        'relative',
        bytes(1),
      ),
      encryptedAbsoluteTitle: encryptPageTitle(
        oldKeyring,
        'p1',
        'absolute',
        bytes(2),
      ),
      encryptedUpdates: [
        encryptDocUpdate(oldKeyring, 'p1', bytes(3)),
        encryptDocUpdate(oldKeyring, 'p1', bytes(4)),
      ],
      encryptedSnapshots: { s1: snapshot },
    };

    return { oldKeyring, page, destGroup: createSymmetricKeyring() };
  }

  it('re-encrypts everything under a new keyring that only the new group opens', () => {
    const { oldKeyring, page, destGroup } = setup();

    const moved = movePageCrypto({
      pageId: 'p1',
      oldKeyring,
      destGroupContentKeyring: destGroup,
      page,
      mergeUpdates: merge,
    });

    const keyring = unwrapPageKeyring(
      createSymmetricKeyring(moved.encryptedKeyring),
      destGroup,
      'p1',
    );

    expect(
      decryptPageTitle(keyring, 'p1', 'relative', moved.encryptedRelativeTitle),
    ).toEqual(bytes(1));
    expect(
      decryptPageTitle(keyring, 'p1', 'absolute', moved.encryptedAbsoluteTitle),
    ).toEqual(bytes(2));
    expect(decryptDocUpdate(keyring, 'p1', moved.encryptedUpdate)).toEqual(
      bytes(3, 4),
    );
    expect(
      openSnapshot({
        pageId: 'p1',
        pageKeyring: keyring,
        snapshot: moved.encryptedSnapshots.s1,
      }),
    ).toEqual(bytes(7, 7));

    // Nothing is left under the old keyring
    expect(() =>
      decryptDocUpdate(oldKeyring, 'p1', moved.encryptedUpdate),
    ).toThrow();
    expect(() =>
      decryptPageTitle(
        oldKeyring,
        'p1',
        'relative',
        moved.encryptedRelativeTitle,
      ),
    ).toThrow();
  });

  it('leaves out an update that cannot be opened, and says so, instead of losing the page', () => {
    const { oldKeyring, page, destGroup } = setup();
    const errors: unknown[] = [];

    page.encryptedUpdates.push(bytes(0, 0, 0));

    const moved = movePageCrypto({
      pageId: 'p1',
      oldKeyring,
      destGroupContentKeyring: destGroup,
      page,
      mergeUpdates: merge,
      onUpdateError: (error) => errors.push(error),
    });

    expect(errors).toHaveLength(1);

    const keyring = unwrapPageKeyring(
      createSymmetricKeyring(moved.encryptedKeyring),
      destGroup,
      'p1',
    );

    expect(decryptDocUpdate(keyring, 'p1', moved.encryptedUpdate)).toEqual(
      bytes(3, 4),
    );
  });
});

describe('where the contexts of a page are written', () => {
  it('only in page-crypto: the contexts are stored data, so there is one place for them', () => {
    const contexts =
      /'Page(DocUpdate|AwarenessUpdate|Keyring|RelativeTitle|AbsoluteTitle|SnapshotSymmetricKey|SnapshotData)'/;
    const src = path.join(__dirname, '../src');
    const found: string[] = [];

    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const file = path.join(dir, name);

        if (statSync(file).isDirectory()) {
          walk(file);
        } else if (
          /\.(ts|vue)$/.test(name) &&
          path.relative(src, file) !== path.join('core', 'page-crypto.ts') &&
          contexts.test(readFileSync(file, 'utf8'))
        ) {
          found.push(path.relative(src, file));
        }
      }
    };

    walk(src);

    expect(found).toEqual([]);
  });
});

describe('what was written while the page key was rotating', () => {
  afterEach(() => vi.useRealTimers());

  it('still opens long after, until a merge re-encrypts it', () => {
    vi.useFakeTimers({ toFake: ['Date'] });

    const groupContentKeyring = createSymmetricKeyring();
    const oldKeyring = createSymmetricKeyring();
    // Stored by another browser after the rotation was asked for
    const straggler = encryptDocUpdate(oldKeyring, 'p1', bytes(7));

    const rotated = rotatePageKey({
      pageId: 'p1',
      pageKeyring: oldKeyring,
      groupContentKeyring,
      request: {
        encryptedRelativeTitle: encryptPageTitle(
          oldKeyring,
          'p1',
          'relative',
          bytes(1),
        ),
        encryptedAbsoluteTitle: encryptPageTitle(
          oldKeyring,
          'p1',
          'absolute',
          bytes(2),
        ),
        encryptedSnapshotSymmetricKeys: new Map(),
      },
    });

    // The next merge is only asked for when someone opens the page again
    vi.advanceTimersByTime(30 * 24 * 60 * 60 * 1000);

    const stored = unwrapPageKeyring(
      createSymmetricKeyring(rotated.encryptedKeyring),
      groupContentKeyring,
      'p1',
    );

    expect(decryptDocUpdate(stored, 'p1', straggler)).toEqual(bytes(7));
  });
});
