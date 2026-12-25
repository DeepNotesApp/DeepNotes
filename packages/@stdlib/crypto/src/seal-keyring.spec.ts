import { concatUint8Arrays } from '@stdlib/misc';
import sodium from 'libsodium-wrappers-sumo';
import { beforeAll, describe, expect, it } from 'vitest';

import { createKeyring } from './keyrings/keyring';
import { createPrivateKeyring } from './keyrings/private-keyring';
import { createSymmetricKeyring } from './keyrings/symmetric-keyring';
import { isKeyringReadable, sealKeyring } from './seal-keyring';
import { DataLayer } from './wrapped-data';

/** As stored by the first versions: the layers, then the content */
const oldFormat = (key: Uint8Array) =>
  concatUint8Arrays(new Uint8Array([DataLayer.Raw]), key);

function recipient() {
  const pair = sodium.crypto_box_keypair();

  return {
    raw: pair.publicKey,
    publicKeyring: createKeyring(pair.publicKey),
    privateKeyring: createPrivateKeyring(pair.privateKey),
  };
}

describe('sealing a keyring', () => {
  beforeAll(async () => {
    await sodium.ready;
  });

  it('is opened by the private key only, to the same keys', async () => {
    const { publicKeyring, privateKeyring } = recipient();
    const keyring = createSymmetricKeyring().addKey();

    const sealed = createSymmetricKeyring(
      await sealKeyring(keyring.wrappedValue, publicKeyring.wrappedValue),
    );

    expect(sealed.layers).toEqual([DataLayer.Asymmetric, DataLayer.Raw]);
    expect(sealed.keys).toEqual([]);

    const opened = sealed.unwrapAsymmetric(privateKeyring);

    expect(opened.content).toEqual(keyring.content);
    expect(opened.keyMetadata).toEqual(keyring.keyMetadata);
    expect(() => sealed.unwrapAsymmetric(recipient().privateKeyring)).toThrow();
  });

  it('takes the old format of both keyrings', async () => {
    const { raw, privateKeyring } = recipient();
    const key = createSymmetricKeyring().content;

    const sealed = await sealKeyring(oldFormat(key), oldFormat(raw));

    expect(
      createSymmetricKeyring(sealed).unwrapAsymmetric(privateKeyring).content,
    ).toEqual(key);
  });

  it('still opens after the recipient replaced their keys', async () => {
    const { publicKeyring, privateKeyring } = recipient();
    const keyring = createSymmetricKeyring();
    const sealed = await sealKeyring(
      keyring.wrappedValue,
      publicKeyring.wrappedValue,
    );
    const next = sodium.crypto_box_keypair();

    expect(
      createSymmetricKeyring(sealed).unwrapAsymmetric(
        privateKeyring.addKey(next.privateKey),
      ).content,
    ).toEqual(keyring.content);
  });

  it('refuses what is locked already, and a recipient that is no public key', async () => {
    const { publicKeyring } = recipient();
    const keyring = createSymmetricKeyring();
    const sealed = await sealKeyring(
      keyring.wrappedValue,
      publicKeyring.wrappedValue,
    );

    await expect(
      sealKeyring(sealed, publicKeyring.wrappedValue),
    ).rejects.toThrow('already locked');
    await expect(sealKeyring(keyring.wrappedValue, sealed)).rejects.toThrow(
      'not readable',
    );
    await expect(
      sealKeyring(keyring.wrappedValue, oldFormat(new Uint8Array(5))),
    ).rejects.toThrow('wrong size');
    await expect(
      sealKeyring(oldFormat(new Uint8Array(5)), publicKeyring.wrappedValue),
    ).rejects.toThrow('no whole keys');
  });

  it('tells a readable keyring from any other bytes', () => {
    const keyring = createSymmetricKeyring();

    expect(isKeyringReadable(keyring.wrappedValue)).toBe(true);
    expect(isKeyringReadable(oldFormat(keyring.content))).toBe(true);
    expect(isKeyringReadable(keyring.wrapSymmetric(keyring).wrappedValue)).toBe(
      false,
    );

    // Without a raw layer anywhere, or not a keyring at all
    for (const bytes of [[], [1], [2, 2, 2], [3], [3, 1, 2], [200, 1]]) {
      expect(isKeyringReadable(new Uint8Array(bytes))).toBe(false);
    }
  });
});
