import {
  createSymmetricKeyring,
  DataLayer,
  wrapSymmetricKey,
} from '@stdlib/crypto';
import sodium from 'libsodium-wrappers-sumo';
import { beforeAll, describe, expect, it } from 'vitest';

import { getRegistrationValues } from '../src/features/auth/register';

beforeAll(async () => {
  await sodium.ready;
});

describe('what registering sends the server', () => {
  it('keeps the first page keyring wrapped by the group, never in the clear', async () => {
    const values = await getRegistrationValues({
      derivedUserValues: { masterKey: wrapSymmetricKey() } as any,
    });

    const stored = createSymmetricKeyring(
      values.pageCreation.pageEncryptedSymmetricKeyring,
    );

    // A keyring in the clear (Raw) is a page key the server could read
    expect(stored.topLayer).toBe(DataLayer.Symmetric);

    // The group's content keyring, which the server never holds in the clear
    const contentKeyring = createSymmetricKeyring(
      values.groupCreation.groupEncryptedContentKeyring,
    );

    expect(contentKeyring.topLayer).toBe(DataLayer.Symmetric);
  });
});
