// What a group's password unlocks stays unlocked, also when the group's keys
// are read again
import { cipherContext } from '@deeplib/misc';
import { createSymmetricKeyring, DataLayer } from '@stdlib/crypto';
import sodium from 'libsodium-wrappers-sumo';
import { createPinia, setActivePinia } from 'pinia';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { shallowRef, watchEffect } from 'vue';

import { createGroupContentKeyrings } from '../src/core/computed/group-content-keyrings';
import { clientServices } from '../src/core/services';
import { pagesStore } from '../src/core/stores';

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('a password protected group', () => {
  beforeAll(async () => {
    await sodium.ready;
  });
  beforeEach(() => setActivePinia(createPinia()));

  function setup() {
    const access = createSymmetricKeyring();
    const password = createSymmetricKeyring();
    const content = createSymmetricKeyring();

    const protect = (keyring: typeof content, passwordKey = password) =>
      keyring
        .wrapSymmetric(passwordKey, {
          associatedData: cipherContext(
            'GroupContentKeyringPasswordProtection',
            { groupId: 'group' },
          ),
        })
        .wrapSymmetric(access, {
          associatedData: cipherContext('GroupContentKeyring', {
            groupId: 'group',
          }),
        }).wrappedValue;

    const stored = shallowRef(protect(content));

    const keyrings = createGroupContentKeyrings(
      {
        groupPasswordKey: clientServices().groupPasswordKey,
        realtime: { globalCtx: { hgetAsync: () => stored.value } },
      } as any,
      {
        groupAccessKeyrings: () => ({ getAsync: async () => access }),
      } as any,
    );

    // As the page view does: it reads again after every change
    let seen: ReturnType<typeof createSymmetricKeyring> | undefined;
    watchEffect(() => {
      seen = keyrings('group').get() ?? seen;
    });

    const enter = () => {
      pagesStore().groupPasswordKeys.group = password;
    };

    return { content, protect, stored, enter, seen: () => seen! };
  }

  it('is locked until the password is entered, and then stays open', async () => {
    const { content, enter, seen } = setup();
    await settle();
    expect(seen().topLayer).toBe(DataLayer.Symmetric);

    enter();
    await settle();
    expect(seen().topLayer).toBe(DataLayer.Raw);

    await settle();
    expect(seen().content).toEqual(content.content);
    expect(seen().topLayer).toBe(DataLayer.Raw);
  });

  it('stays open when its keys are replaced', async () => {
    const { content, protect, stored, enter, seen } = setup();
    enter();
    await settle();

    const rotated = content.addKey();
    stored.value = protect(rotated);
    await settle();

    expect(seen().content).toEqual(rotated.content);
  });

  it('locks again when the password is changed', async () => {
    const { content, protect, stored, enter, seen } = setup();
    enter();
    await settle();

    stored.value = protect(content, createSymmetricKeyring());
    await settle();

    expect(seen().topLayer).toBe(DataLayer.Symmetric);
  });
});
