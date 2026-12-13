import { addHours } from '@stdlib/misc';
import sodium from 'libsodium-wrappers-sumo';
import { pack } from 'msgpackr';
import { beforeAll, describe } from 'vitest';

import { DataLayer, wrapSymmetricKey } from '..';
import { createKeyring, RETIRED_KEYS_KEPT } from './keyring';

describe('Keyring', () => {
  // The library loads asynchronously
  beforeAll(async () => {
    await sodium.ready;
  });

  it('should work with new format', () => {
    const keyring = createKeyring(
      new Uint8Array([
        3,
        ...pack({
          layers: [1, 2, 1, 0],
          metadata: {
            keys: [
              { rotationDate: new Date() },
              { rotationDate: new Date() },
              { rotationDate: new Date() },
            ],
          },
          content: new Uint8Array(96),
        }),
      ]),
    );

    expect(keyring.layers).toEqual([1, 2, 1, 0]);
  });

  it('should work with old format', () => {
    const keyring = createKeyring(
      new Uint8Array([1, 2, 1, 0, ...new Uint8Array(32)]),
    );

    expect(keyring.layers).toEqual([1, 2, 1, 0]);
  });

  it('gives every key of a new raw keyring its own metadata', () => {
    const keyring = createKeyring(new Uint8Array([0, ...new Uint8Array(96)]));

    const [first, second, third] = keyring.keyMetadata;

    expect(first).not.toBe(second);
    expect(second).not.toBe(third);

    // Each key is dated on its own, so the dates may be a millisecond apart
    const before = [second, third].map((key) => key.rotationDate.getTime());

    first.rotationDate = new Date(0);

    expect([second, third].map((key) => key.rotationDate.getTime())).toEqual(
      before,
    );
  });

  it('should have correct metadata on raw keyring', () => {
    let keyring = createKeyring(new Uint8Array([0, ...new Uint8Array(96)]));

    expect(keyring.layers).toEqual([DataLayer.Raw]);

    keyring = keyring.wrapSymmetric(wrapSymmetricKey(new Uint8Array(32)));

    expect(keyring.layers).toEqual([DataLayer.Symmetric, DataLayer.Raw]);

    keyring = keyring.unwrapSymmetric(wrapSymmetricKey(new Uint8Array(32)));

    expect(keyring.layers).toEqual([DataLayer.Raw]);

    expect(keyring.keyMetadata.length).toEqual(3);
    expect(keyring.keyMetadata[0].rotationDate).toBeTruthy();
    expect(keyring.keyMetadata[1].rotationDate).toBeTruthy();
    expect(keyring.keyMetadata[2].rotationDate).toBeTruthy();
  });

  /** A raw keyring whose keys were set this many hours ago, current first. */
  const keyringAged = (hoursAgo: number[]) => {
    const now = new Date();

    return createKeyring(
      new Uint8Array([
        3,
        ...pack({
          layers: [DataLayer.Raw],
          metadata: {
            keys: hoursAgo.map((hours) => ({
              rotationDate: addHours(now, -hours),
            })),
          },
          content: new Uint8Array(32 * hoursAgo.length),
        }),
      ]),
    );
  };

  it('keeps the last replaced keys however old they are', () => {
    const keyring = keyringAged(
      Array.from({ length: RETIRED_KEYS_KEPT + 3 }, (_, i) => 1000 + i),
    );

    expect(keyring.keys.length).toEqual(RETIRED_KEYS_KEPT + 1);
    expect(keyring.keyMetadata.length).toEqual(RETIRED_KEYS_KEPT + 1);
  });

  it('keeps any key replaced within the last day', () => {
    const keyring = keyringAged(
      Array.from({ length: RETIRED_KEYS_KEPT + 3 }, (_, i) => i + 1),
    );

    expect(keyring.keys.length).toEqual(RETIRED_KEYS_KEPT + 3);
  });

  it("should reset old key's rotation date after rotation", () => {
    const currentDate = new Date();

    const newKeyring = keyringAged([12, 22, 26, 27]).addKey(new Uint8Array(32));

    expect(newKeyring.keys.length).toEqual(5);

    expect(newKeyring.keyMetadata[1].rotationDate).toSatisfy(
      (date: Date) => Math.abs(date.getTime() - currentDate.getTime()) < 1000,
    );
  });
});
