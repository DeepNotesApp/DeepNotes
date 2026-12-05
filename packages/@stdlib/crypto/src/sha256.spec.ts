import { createHmac } from 'crypto';
import sodium from 'libsodium-wrappers-sumo';
import { beforeAll, describe, expect, it } from 'vitest';

import { hmacSha256, sha256 } from './sha256';

const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString('hex');

// These produce the blind index of every user's address: a change in their
// output would make every account unreachable, so they are pinned.
describe('sha256 and hmacSha256', () => {
  beforeAll(async () => {
    await sodium.ready;
  });

  it('match the published vectors', () => {
    expect(hex(sha256('abc'))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(hex(sha256(''))).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
    // RFC 4231, test case 2 (a 4-byte key: not libsodium's 32)
    expect(hex(hmacSha256('what do ya want for nothing?', 'Jefe'))).toBe(
      '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
    );
  });

  it('agree with Node on keys and messages of every length, with non-ASCII text', () => {
    const texts = [
      '',
      'a',
      'user@example.com',
      'ü漢字😀',
      'x'.repeat(64),
      'y'.repeat(200),
    ];

    for (const key of texts) {
      for (const message of texts) {
        expect(hex(hmacSha256(message, key))).toBe(
          createHmac('sha256', key).update(message).digest('hex'),
        );
      }
    }
  });
});
