// Known answers produced by the code that is running in production. If one of
// these fails after a dependency upgrade, the upgrade would make existing
// users' data unreadable. Fix the upgrade, never the expected values.
import { createHmac } from 'crypto';
import sodium from 'libsodium-wrappers-sumo';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const key = (fill: number) => Buffer.alloc(32, fill).toString('base64');
const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString('hex');
const fromHex = (text: string) => new Uint8Array(Buffer.from(text, 'hex'));
const bytes = (length: number, start: number) =>
  Uint8Array.from({ length }, (_, i) => start + i);

describe('server crypto golden vectors', () => {
  let crypto: typeof import('src/utils/crypto');
  let emails: typeof import('@deeplib/data');

  beforeAll(async () => {
    await sodium.ready;

    vi.stubEnv('USER_REHASHED_LOGIN_HASH_ENCRYPTION_KEY', key(1));
    vi.stubEnv('GROUP_REHASHED_PASSWORD_HASH_ENCRYPTION_KEY', key(2));
    vi.stubEnv('USER_AUTHENTICATOR_SECRET_ENCRYPTION_KEY', key(3));
    vi.stubEnv('USER_RECOVERY_CODES_ENCRYPTION_KEY', key(4));
    vi.stubEnv('USER_EMAIL_ENCRYPTION_KEY', key(5));
    vi.stubEnv('USER_EMAIL_SECRET', 'golden-secret');
    vi.stubEnv('EMAIL_CASE_SENSITIVITY_EXCEPTIONS', '');

    crypto = await import('src/utils/crypto');
    emails = await import('@deeplib/data');
  });

  afterAll(() => {
    vi.unstubAllEnvs();
  });

  it('re-hashes the login hash with the stored salt', () => {
    const values = crypto.derivePasswordValues({
      password: bytes(64, 0),
      salt: bytes(16, 160),
    });

    expect(hex(values.key.value)).toBe(
      '0c0cf947cd704c7a0afba9256dd840500a6e5563abc52d96c0130efaa71ca380',
    );
    expect(hex(values.hash)).toBe(
      'f1311727146403c8289aef11d5c7914ae9e3646b406fb326ae6bc330f1a4448a' +
        '315840d20870321a7e8e7ec0233b1ad1441d1c2b890c50956793db6b61c71b9e',
    );
  });

  it('identifies a device the same way', () => {
    expect(
      hex(
        crypto.getDeviceHash({
          ip: '203.0.113.7',
          userAgent: 'Mozilla/5.0 Test',
          userId: 'V1StGXR8_Z5jdHi6B-myT',
        }),
      ),
    ).toBe('177aa83f5a0b1c3d47beae256c8adf05');
  });

  it('hashes recovery codes the same way, and verifies them', () => {
    const stored = fromHex(
      '32333435363738393a3b3c3d3e3f4041cb406221733e6c9a298c13dbc1205ad9fd687415399214e342f7bc433c9a8368',
    );

    expect(hex(crypto.hashRecoveryCode('abcd-efgh', bytes(16, 50)))).toBe(
      hex(stored),
    );
    expect(crypto.verifyRecoveryCode('abcd-efgh', stored)).toBe(true);
    expect(crypto.verifyRecoveryCode('abcd-efgi', stored)).toBe(false);
  });

  it('reads server-encrypted values that were stored earlier', () => {
    expect(
      crypto.decryptUserRehashedLoginHash(
        fromHex(
          '388afdfd0113142258cad6f3d3b069ba112dccc0a813afc2df0cecec56ec9ac4de5a27c4debf9c85aaa8a21cb816bc569eb1a0a116351c',
        ),
      ),
    ).toBe('login-hash-text');

    expect(
      crypto.decryptGroupRehashedPasswordHash(
        fromHex(
          '6c4c9859ee8a20e2c8c0dfd546a1491a721276a40df40bde9dbb120e9916287e931fecea2f6f36411377951805f117e5e33322b2c3a9a5',
        ),
      ),
    ).toBe('group-hash-text');

    expect(
      crypto.decryptUserAuthenticatorSecret(
        fromHex(
          'b5075ef1b74563ca9738e75e64d7890815feb879fed33b025ff807fde7eed445ca289a019c9677cf034071390c1b60df6ea0d3a8ff4a915a',
        ),
      ),
    ).toBe('JBSWY3DPEHPK3PXP');

    expect(
      crypto
        .decryptRecoveryCodes(
          fromHex(
            'd6d7f4870d1c53db4df0839260b52e55ed1b67a62d179b5f108fa4006d52a8fd11c10c7ade9576a9d12858c102c8ac45448cf7',
          ),
        )
        .map((code) => Array.from(code)),
    ).toEqual([
      [1, 2, 3],
      [4, 5, 6],
    ]);
  });

  it('reads an encrypted email address stored earlier', () => {
    expect(
      emails.decryptUserEmail(
        fromHex(
          'ccb5767e748457a326b25d9557145edf2bda1c8662a8c5c1d32961c2cd5bb92442bcaabc760068963b52f72dac809d5af552b8eefdbe5069a830d9523a223732',
        ),
      ),
    ).toBe('golden@example.com');
  });

  it('identifies an account by the same email hash', () => {
    const expected =
      '204e2a099e5a8fa100e6b6104c2d82b5ff4407ae32e1ed2ef99e9007d8dd2e82';

    expect(hex(emails.hashUserEmail('golden@example.com'))).toBe(expected);
    // Checked with a second implementation
    expect(
      createHmac('sha256', 'golden-secret')
        .update('golden@example.com')
        .digest('hex'),
    ).toBe(expected);
    // Case does not matter, except for the old accounts that are listed
    expect(hex(emails.hashUserEmail('Golden@Example.com'))).toBe(expected);
  });

  it('keeps the case of listed addresses, for the old accounts', () => {
    vi.stubEnv('EMAIL_CASE_SENSITIVITY_EXCEPTIONS', 'Old@Example.com;x@y.z');

    try {
      expect(hex(emails.hashUserEmail('Old@Example.com'))).toBe(
        createHmac('sha256', 'golden-secret')
          .update('Old@Example.com')
          .digest('hex'),
      );
      expect(hex(emails.hashUserEmail('old@example.com'))).toBe(
        createHmac('sha256', 'golden-secret')
          .update('old@example.com')
          .digest('hex'),
      );
      expect(hex(emails.hashUserEmail('Old@Example.com'))).not.toBe(
        hex(emails.hashUserEmail('old@example.com')),
      );
    } finally {
      vi.stubEnv('EMAIL_CASE_SENSITIVITY_EXCEPTIONS', '');
    }
  });
});
