import sodium from 'libsodium-wrappers-sumo';

import type { KeyPair } from '../keys/key-pair';
import type { PrivateKey } from '../keys/private-key';
import type { PublicKey } from '../keys/public-key';
import type { SymmetricKey } from '../keys/symmetric-key';
import { wrapSymmetricKey } from '../keys/symmetric-key';
import type { DataLayer } from '../wrapped-data';
import type { IKeyring, KeyMetadata, Keyring } from './keyring';
import { createKeyring } from './keyring';

export class SymmetricKeyring implements IKeyring, SymmetricKey {
  private readonly _keyring: Keyring;

  keys: SymmetricKey[] = [];

  get topKey(): SymmetricKey {
    return this.keys[0];
  }

  addKey(key = sodium.crypto_aead_xchacha20poly1305_ietf_keygen()) {
    return createSymmetricKeyring(this._keyring.addKey(key).wrappedValue);
  }

  constructor(
    value = sodium.crypto_aead_xchacha20poly1305_ietf_keygen(),
    params?: { raw?: boolean; locked?: boolean },
  ) {
    this._keyring = createKeyring(value, params);

    this.keys = this._keyring.keys.map((key) => wrapSymmetricKey(key));
  }

  get keyMetadata(): KeyMetadata[] {
    return this._keyring.keyMetadata;
  }
  get content(): Uint8Array {
    return this._keyring.content;
  }
  get wrappedValue(): Uint8Array {
    return this._keyring.wrappedValue;
  }
  get value(): Uint8Array {
    return this._keyring.value;
  }

  get layers(): DataLayer[] {
    return this._keyring.layers;
  }
  get topLayer(): DataLayer {
    return this._keyring.topLayer;
  }
  hasLayer(layer: DataLayer) {
    return this._keyring.hasLayer(layer);
  }
  countLayerType(layer: DataLayer) {
    return this._keyring.countLayerType(layer);
  }

  wrapSymmetric(
    symmetricKey: SymmetricKey,
    params?: {
      nonce?: Uint8Array;
      includeNonce?: boolean;
      associatedData?: object;
      padding?: boolean;
    },
  ) {
    return createSymmetricKeyring(
      this._keyring.wrapSymmetric(symmetricKey, params).wrappedValue,
    );
  }
  unwrapSymmetric(
    symmetricKey: SymmetricKey,
    params?: {
      nonce?: Uint8Array;
      associatedData?: object;
      padding?: boolean;
    },
  ) {
    return createSymmetricKeyring(
      this._keyring.unwrapSymmetric(symmetricKey, params).wrappedValue,
    );
  }

  wrapAsymmetric(
    keyPair: KeyPair,
    recipientsPublicKey: PublicKey,
    params?: { padding?: boolean },
  ) {
    return createSymmetricKeyring(
      this._keyring.wrapAsymmetric(keyPair, recipientsPublicKey, params)
        .wrappedValue,
    );
  }
  unwrapAsymmetric(privateKey: PrivateKey, params?: { padding?: boolean }) {
    return createSymmetricKeyring(
      this._keyring.unwrapAsymmetric(privateKey, params).wrappedValue,
    );
  }

  encrypt(
    plaintext: Uint8Array,
    params?: {
      nonce?: Uint8Array;
      includeNonce?: boolean;
      associatedData?: object;
      padding?: boolean;
    },
  ): Uint8Array {
    return this.topKey.encrypt(plaintext, params);
  }
  decrypt(
    ciphertext: Uint8Array,
    params?: {
      nonce?: Uint8Array;
      includeNonce?: boolean;
      associatedData?: object;
      padding?: boolean;
    },
  ): Uint8Array {
    let _error;

    for (let i = 0; i < this.keys.length; i++) {
      try {
        return this.keys[i].decrypt(ciphertext, params);
      } catch (error) {
        _error = error;
      }
    }

    throw _error;
  }
}

export function createSymmetricKeyring(
  value = sodium.crypto_aead_xchacha20poly1305_ietf_keygen(),
  params?: { raw?: boolean; locked?: boolean },
): SymmetricKeyring {
  return new SymmetricKeyring(value, params);
}
