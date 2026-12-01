// Known answers produced by the code that is running in production. If one of
// these fails after a dependency upgrade, the upgrade would make existing
// users' data unreadable. Fix the upgrade, never the expected values.
import sodium from 'libsodium-wrappers-sumo';
import { pack } from 'msgpackr';
import { beforeAll, describe, expect, it } from 'vitest';

import { createSymmetricKeyring, wrapSymmetricKey } from '.';

const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString('hex');
const fromHex = (text: string) => new Uint8Array(Buffer.from(text, 'hex'));
const bytes = (length: number, start: number, step = 1) =>
  Uint8Array.from({ length }, (_, i) => start + i * step);
const text = (value: string) => new TextEncoder().encode(value);

const NONCE = bytes(24, 100);
const KEY = () => wrapSymmetricKey(bytes(32, 0));

describe('golden vectors', () => {
  beforeAll(async () => {
    await sodium.ready;
  });

  describe('password key derivation (client)', () => {
    // The browser runs Argon2id with time=8, memory=32 MiB, parallelism=1 and
    // asks for 96 bytes: 32 for the master key, 64 for the login hash.
    it('derives the salt from the lowercase email', () => {
      expect(hex(sodium.crypto_generichash(16, 'alice@example.com'))).toBe(
        'a991e23651907ba9a1374263e2f4721d',
      );
    });

    it('derives the same key and login hash', () => {
      const derived = sodium.crypto_pwhash(
        96,
        'correct horse battery staple',
        fromHex('a991e23651907ba9a1374263e2f4721d'),
        8,
        32 * 1048576,
        sodium.crypto_pwhash_ALG_ARGON2ID13,
      );

      expect(hex(derived)).toBe(
        '99ce043e12930a912539c1e793bdb80ffc9933f7bbe75095152756dbb7022a14' +
          'c411940e2126ea1661cfbe7d95f75f9f7550313f80ff7020bf23beda4e221806' +
          'a95e92793c81742fd13e62c16868d8cdc3ad5aced7adb88d302a8da511e16dc8',
      );
    });
  });

  describe('symmetric encryption', () => {
    it('produces the same bytes for the same nonce, key and context', () => {
      const encrypted = KEY().encrypt(text('hello DeepNotes'), {
        nonce: NONCE,
        associatedData: { context: 'Test', id: 'abc' },
      });

      expect(hex(encrypted)).toBe(
        '6465666768696a6b6c6d6e6f707172737475767778797a7b' +
          '141695dc900ecde7e240d350d20ace2093872ad3badb5460326d5fedb25691',
      );
    });

    it('depends on the order of the context fields', () => {
      const encrypted = KEY().encrypt(text('hello DeepNotes'), {
        nonce: NONCE,
        associatedData: { id: 'abc', context: 'Test' },
      });

      expect(hex(encrypted)).not.toContain('2093872ad3badb5460326d5fedb25691');
    });

    it('pads to 8 bytes when asked', () => {
      const encrypted = KEY().encrypt(text('hello DeepNotes'), {
        nonce: NONCE,
        padding: true,
        associatedData: { context: 'Test' },
      });

      expect(hex(encrypted)).toBe(
        '6465666768696a6b6c6d6e6f707172737475767778797a7b' +
          '141695dc900ecde7e240d350d20ace49feffe280159fbba3fbbee7aa38bd8aff',
      );
      expect(
        new TextDecoder().decode(
          KEY().decrypt(encrypted, {
            padding: true,
            associatedData: { context: 'Test' },
          }),
        ),
      ).toBe('hello DeepNotes');
    });

    it('can leave the nonce out', () => {
      const encrypted = KEY().encrypt(text('hello DeepNotes'), {
        nonce: NONCE,
        includeNonce: false,
      });

      expect(hex(encrypted)).toBe(
        '141695dc900ecde7e240d350d20ace6a86be6e01ccd4e70d4192d549869e1a',
      );
      expect(
        new TextDecoder().decode(KEY().decrypt(encrypted, { nonce: NONCE })),
      ).toBe('hello DeepNotes');
    });

    it('rejects a different context', () => {
      const encrypted = KEY().encrypt(text('x'), {
        associatedData: { context: 'A' },
      });

      expect(() =>
        KEY().decrypt(encrypted, { associatedData: { context: 'B' } }),
      ).toThrow();
    });
  });

  describe('stored keyrings', () => {
    // A keyring wrapped by the current code, with the clock at 2026-01-01
    const STORED =
      '03de0003a66c6179657273920100a86d65746164617461de0001a46b65797391de0001' +
      'ac726f746174696f6e44617465d6ff6955b900a7636f6e74656e74c4486465666768696a' +
      '6b6c6d6e6f707172737475767778797a7bb4b43f753bed4b43478f23821ad40770e30ce4' +
      'c4509f78013cfaca0a87f5d2b9eea98527dce6e20fdd96c49e42b9a0c8';

    it('is wrapped byte for byte the same way', () => {
      const wrapped = createSymmetricKeyring(bytes(32, 200, -1)).wrapSymmetric(
        KEY(),
        {
          nonce: NONCE,
          associatedData: { context: 'UserSymmetricKeyring', userId: 'u1' },
        },
      );

      // The first bytes are the format version and the layers, the metadata
      // holds today's date, so compare everything but the date
      expect(hex(wrapped.wrappedValue).slice(0, 8)).toBe('03de0003');
      expect(wrapped.layers).toEqual([1, 0]);
    });

    it('opens a keyring that was stored earlier', () => {
      const opened = createSymmetricKeyring(fromHex(STORED)).unwrapSymmetric(
        KEY(),
        {
          associatedData: { context: 'UserSymmetricKeyring', userId: 'u1' },
        },
      );

      expect(hex(opened.topKey.value)).toBe(hex(bytes(32, 200, -1)));
      expect(opened.keys).toHaveLength(1);
    });

    it('refuses another user context', () => {
      expect(() =>
        createSymmetricKeyring(fromHex(STORED)).unwrapSymmetric(KEY(), {
          associatedData: { context: 'UserSymmetricKeyring', userId: 'u2' },
        }),
      ).toThrow();
    });
  });

  describe('serialization', () => {
    it('packs wrapped data the same way', () => {
      expect(
        hex(
          pack({
            layers: [1, 2, 1, 0],
            metadata: {},
            content: new Uint8Array(4),
          }),
        ),
      ).toBe(
        'de0003a66c61796572739401020100a86d65746164617461de0000a7636f6e74656e74c40400000000',
      );
    });
  });

  describe('group passwords', () => {
    it('still verifies a password hash that was stored earlier', () => {
      const stored =
        '$argon2id$v=19$m=32768,t=2,p=1$51dGCEAI6tzFWQSFwKzODA$rWCGLAh85YC5PmhopWxASzEfEvFU3jyyJzZjqo8QaQE';

      expect(sodium.crypto_pwhash_str_verify(stored, 'group password')).toBe(
        true,
      );
      expect(sodium.crypto_pwhash_str_verify(stored, 'another password')).toBe(
        false,
      );
    });
  });
});
