import { addDays } from '@stdlib/misc';

import type { KeyPair } from '../keys/key-pair';
import type { PrivateKey } from '../keys/private-key';
import type { PublicKey } from '../keys/public-key';
import type { SymmetricKey } from '../keys/symmetric-key';
import type { Wrappable } from '../wrapped-data';
import { DataLayer, WrappedData } from '../wrapped-data';

export interface KeyMetadata {
  rotationDate: Date;
}

export interface IKeyring extends Wrappable {
  get keyMetadata(): KeyMetadata[];

  get content(): Uint8Array;
  get wrappedValue(): Uint8Array;

  addKey(key: Uint8Array): Wrappable;
}

/**
 * How many replaced keys are kept however old they are. Not everything is
 * encrypted anew by the rotation itself: what another browser wrote while it
 * ran is only rewritten by the next merge of the page (which may be months
 * later), and some things sent to a user (notifications, their name in an
 * invitation) never are. Without its key, such data is lost for good.
 */
export const RETIRED_KEYS_KEPT = 8;

export class Keyring implements Wrappable, IKeyring {
  private readonly _wrappedData: WrappedData;

  keys: Uint8Array[] = [];

  constructor(value: Uint8Array, params?: { raw?: boolean; locked?: boolean }) {
    const raw = params?.raw ?? value.length <= 32;

    this._wrappedData = new WrappedData(value, { raw });

    if (this._wrappedData.topLayer !== DataLayer.Raw) {
      return;
    }

    this.keys = decodeKeys(this._wrappedData.content);

    if (this._wrappedData.metadata.keys == null) {
      // One object per key: a shared one would let a change to one key's date
      // change them all
      this._wrappedData.metadata.keys = this.keys.map(() => ({
        rotationDate: new Date(),
      }));
    }

    this.trimExpiredKeys();
  }

  trimExpiredKeys() {
    if (this._wrappedData.topLayer !== DataLayer.Raw) {
      throw new Error('Cannot trim keys on non-raw keyring.');
    }

    const currentDate = new Date();
    const metadata = this.keyMetadata;

    const unexpiredIndexes = this.keys
      .map((_, index) => index)
      .filter((index) => {
        // Index 0 is the current key
        return (
          index <= RETIRED_KEYS_KEPT ||
          addDays(metadata[index].rotationDate, 1) > currentDate
        );
      });

    this.keys = this.keys.filter((_, index) =>
      unexpiredIndexes.includes(index),
    );
    this._wrappedData.content = encodeKeys(this.keys);

    this._wrappedData.metadata.keys = metadata.filter((_, index) =>
      unexpiredIndexes.includes(index),
    );
  }

  get layers() {
    return this._wrappedData.layers;
  }
  get topLayer() {
    return this._wrappedData.topLayer;
  }
  hasLayer(layer: DataLayer) {
    return this._wrappedData.hasLayer(layer);
  }
  countLayerType(layer: DataLayer) {
    return this._wrappedData.countLayerType(layer);
  }

  get topKey() {
    return this.keys[0];
  }

  get keyMetadata(): KeyMetadata[] {
    return this._wrappedData.metadata.keys ?? [];
  }

  clone() {
    return createKeyring(this._wrappedData.value);
  }

  addKey(key: Uint8Array) {
    if (this._wrappedData.topLayer !== DataLayer.Raw) {
      throw new Error('Cannot add key to non-raw keyring.');
    }

    const result = this.clone();

    result.keyMetadata[0].rotationDate = new Date();

    result.keys.unshift(key);
    result.keyMetadata.unshift({ rotationDate: new Date() });

    result.trimExpiredKeys();

    return result;
  }

  get content() {
    return this._wrappedData.content;
  }
  get wrappedValue() {
    return this._wrappedData.value;
  }
  get value() {
    return this.topKey;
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
    return createKeyring(
      this._wrappedData.wrapSymmetric(symmetricKey, params).value,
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
    return createKeyring(
      this._wrappedData.unwrapSymmetric(symmetricKey, params).value,
    );
  }

  wrapAsymmetric(
    keyPair: KeyPair,
    recipientsPublicKey: PublicKey,
    params?: { padding?: boolean },
  ) {
    return createKeyring(
      this._wrappedData.wrapAsymmetric(keyPair, recipientsPublicKey, params)
        .value,
    );
  }
  unwrapAsymmetric(privateKey: PrivateKey, params?: { padding?: boolean }) {
    return createKeyring(
      this._wrappedData.unwrapAsymmetric(privateKey, params).value,
    );
  }
}

export function createKeyring(
  value: Uint8Array,
  params?: { raw?: boolean; locked?: boolean },
): Keyring {
  return new Keyring(value, params);
}

export function decodeKeys(input: Uint8Array): Uint8Array[] {
  const keys: Uint8Array[] = [];

  for (let i = 0; i < input.length / 32; ++i) {
    keys.push(input.slice(i * 32, i * 32 + 32));
  }

  return keys;
}

export function encodeKeys(keys: Uint8Array[]): Uint8Array {
  return Uint8Array.from(
    keys.reduce((acc, key) => acc.concat(Array.from(key)), [] as number[]),
  );
}
