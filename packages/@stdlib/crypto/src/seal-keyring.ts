import { equalUint8Arrays } from '@stdlib/misc';
import sodium from 'libsodium-wrappers-sumo';

import { createKeyring } from './keyrings/keyring';
import { wrapKeyPair } from './keys/key-pair';
import { wrapPrivateKey } from './keys/private-key';
import { wrapPublicKey } from './keys/public-key';
import { DataLayer, WrappedData } from './wrapped-data';

/**
 * Whether a stored keyring has no lock on it: whoever holds the bytes holds the
 * keys. Reads only the header, and takes any bytes (they may come from a user).
 */
export function isKeyringReadable(value: Uint8Array): boolean {
  if (value.length === 0) {
    return false;
  }

  // The old format starts with the layers themselves, the new one with a 3
  if (value[0] < 3) {
    return value[0] === DataLayer.Raw;
  }

  try {
    return new WrappedData(value).topLayer === DataLayer.Raw;
  } catch {
    return false;
  }
}

/**
 * Locks a readable keyring so that only the holder of a private key opens it,
 * knowing no more than the public one. The keys inside stay the same.
 *
 * The sender is a key pair made here and thrown away: with it, the result is
 * opened again before it is returned, because a wrong one would lose the keys
 * for good. What cannot be checked from here is that somebody holds the
 * recipient's private key.
 */
export async function sealKeyring(
  keyring: Uint8Array,
  recipientsPublicKeyring: Uint8Array,
): Promise<Uint8Array> {
  await sodium.ready;

  if (!isKeyringReadable(keyring)) {
    throw new Error('The keyring is already locked.');
  }
  if (!isKeyringReadable(recipientsPublicKeyring)) {
    throw new Error('The public keyring is not readable.');
  }

  // Not through `createKeyring`, which drops expired keys and adds dates
  const original = new WrappedData(keyring);
  const recipient = createKeyring(recipientsPublicKeyring).topKey;

  if (original.content.length === 0 || original.content.length % 32 !== 0) {
    throw new Error('The keyring holds no whole keys.');
  }
  if (recipient?.length !== sodium.crypto_box_PUBLICKEYBYTES) {
    throw new Error('The public key has the wrong size.');
  }

  const sender = sodium.crypto_box_keypair();

  const sealed = original.wrapAsymmetric(
    wrapKeyPair(
      wrapPublicKey(sender.publicKey),
      wrapPrivateKey(sender.privateKey),
    ),
    wrapPublicKey(recipient),
  ).value;

  // Both ends of a box derive the same secret, so the sender can open it too

  const stored = new WrappedData(sealed);
  const nonceStart = sodium.crypto_box_PUBLICKEYBYTES;
  const boxStart = nonceStart + sodium.crypto_box_NONCEBYTES;
  const opened = sodium.crypto_box_open_easy(
    stored.content.slice(boxStart),
    stored.content.slice(nonceStart, boxStart),
    recipient,
    sender.privateKey,
  );

  if (
    stored.layers.join() !== [DataLayer.Asymmetric, DataLayer.Raw].join() ||
    !equalUint8Arrays(opened, original.content)
  ) {
    throw new Error('The sealed keyring does not open to the same keys.');
  }

  return sealed;
}
