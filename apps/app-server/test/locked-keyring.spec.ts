import { createSymmetricKeyring } from '@stdlib/crypto';
import sodium from 'libsodium-wrappers-sumo';
import { beforeAll, describe, expect, it } from 'vitest';

import { pageCreationSchema } from '../src/utils/pages';

describe('the keyring of a new page', () => {
  beforeAll(async () => {
    await sodium.ready;
  });

  const parse = (pageEncryptedSymmetricKeyring: Uint8Array) =>
    pageCreationSchema().safeParse({
      pageEncryptedSymmetricKeyring,
      pageEncryptedRelativeTitle: new Uint8Array(),
      pageEncryptedAbsoluteTitle: new Uint8Array(),
    }).success;

  it('is refused if the server could read it', () => {
    const keyring = createSymmetricKeyring();

    expect(parse(keyring.wrappedValue)).toBe(false);
    expect(
      parse(keyring.wrapSymmetric(createSymmetricKeyring()).wrappedValue),
    ).toBe(true);
  });
});
