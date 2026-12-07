import type { KeyPair } from '../keys/key-pair';
import type { PrivateKey } from '../keys/private-key';
import { wrapPrivateKey } from '../keys/private-key';
import type { PublicKey } from '../keys/public-key';
import type { SymmetricKey } from '../keys/symmetric-key';
import { DataLayer } from '../wrapped-data';
import type { IKeyring, KeyMetadata, Keyring } from './keyring';
import { createKeyring } from './keyring';

export class PrivateKeyring implements IKeyring, PrivateKey {
  private readonly _keyring: Keyring;

  keys: PrivateKey[] = [];

  get topKey(): PrivateKey {
    return this.keys[0];
  }

  addKey(key: Uint8Array) {
    return createPrivateKeyring(this._keyring.addKey(key).wrappedValue);
  }

  constructor(value: Uint8Array, params?: { raw?: boolean }) {
    this._keyring = createKeyring(value, params);

    this.keys = this._keyring.keys.map((key) => wrapPrivateKey(key));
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
    return createPrivateKeyring(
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
    return createPrivateKeyring(
      this._keyring.unwrapSymmetric(symmetricKey, params).wrappedValue,
    );
  }

  wrapAsymmetric(
    keyPair: KeyPair,
    recipientsPublicKey: PublicKey,
    params?: { padding?: boolean },
  ) {
    return createPrivateKeyring(
      this._keyring.wrapAsymmetric(keyPair, recipientsPublicKey, params)
        .wrappedValue,
    );
  }
  unwrapAsymmetric(privateKey: PrivateKey, params?: { padding?: boolean }) {
    return createPrivateKeyring(
      this._keyring.unwrapAsymmetric(privateKey, params).wrappedValue,
    );
  }

  encrypt(
    plaintext: Uint8Array,
    recipientsPublicKey: PublicKey,
    sendersPublicKey: PublicKey,
    params?: { padding?: boolean },
  ): Uint8Array {
    if (this._keyring.topLayer !== DataLayer.Raw) {
      throw new Error('Cannot encrypt with non-raw keyring.');
    }

    return this.topKey.encrypt(
      plaintext,
      recipientsPublicKey,
      sendersPublicKey,
      params,
    );
  }
  decrypt(ciphertext: Uint8Array, params?: { padding?: boolean }): Uint8Array {
    if (this._keyring.topLayer !== DataLayer.Raw) {
      throw new Error('Cannot decrypt with non-raw keyring.');
    }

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

export function createPrivateKeyring(
  value: Uint8Array,
  params?: { raw?: boolean },
): PrivateKeyring {
  return new PrivateKeyring(value, params);
}
