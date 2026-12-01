import { wrapSymmetricKey } from '@stdlib/crypto';
import { textToBytes } from '@stdlib/misc';
import sodium from 'libsodium-wrappers-sumo';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

const OLD_KEY = Buffer.alloc(32, 1).toString('base64');
const NEW_KEY = Buffer.alloc(32, 2).toString('base64');

/** The module reads the keys once, so each scenario loads its own copy */
async function loadEmails(key: string, fallback = '') {
  vi.resetModules();
  vi.stubEnv('USER_EMAIL_ENCRYPTION_KEY', key);
  vi.stubEnv('USER_EMAIL_ENCRYPTION_KEY_FALLBACK', fallback);
  vi.stubEnv('EMAIL_CASE_SENSITIVITY_EXCEPTIONS', '');

  return await import('../src/emails');
}

describe('user email encryption', () => {
  beforeAll(async () => {
    await sodium.ready;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  /** Encrypts the way the app always has, independently of the module */
  const encryptWith = (key: string, email: string) =>
    wrapSymmetricKey(new Uint8Array(Buffer.from(key, 'base64'))).encrypt(
      textToBytes(email),
      { padding: true, associatedData: { context: 'UserEmail' } },
    );

  it('reads what it wrote, and what was written before', async () => {
    const emails = await loadEmails(OLD_KEY);

    expect(
      emails.decryptUserEmail(emails.encryptUserEmail('A@example.com')),
    ).toBe('a@example.com');
    expect(emails.decryptUserEmail(encryptWith(OLD_KEY, 'b@example.com'))).toBe(
      'b@example.com',
    );
  });

  it('only reads another key when it is configured', async () => {
    const old = encryptWith(OLD_KEY, 'a@example.com');

    const without = await loadEmails(NEW_KEY);
    expect(() => without.decryptUserEmail(old)).toThrow();
    expect(() => without.reencryptUserEmail(old)).toThrow();

    const with_ = await loadEmails(NEW_KEY, OLD_KEY);
    expect(with_.decryptUserEmail(old)).toBe('a@example.com');
  });

  it('encrypts with the current key only', async () => {
    const emails = await loadEmails(NEW_KEY, OLD_KEY);
    const encrypted = emails.encryptUserEmail('a@example.com');

    const newOnly = await loadEmails(NEW_KEY);
    expect(newOnly.decryptUserEmail(encrypted)).toBe('a@example.com');
  });

  it('moves old values to the current key, keeping the address as is', async () => {
    const emails = await loadEmails(NEW_KEY, OLD_KEY);

    // A legacy account, whose address keeps its capitals
    const moved = emails.reencryptUserEmail(
      encryptWith(OLD_KEY, 'Mixed.Case@Example.com'),
    )!;

    expect(emails.reencryptUserEmail(moved)).toBeNull();

    const newOnly = await loadEmails(NEW_KEY);
    expect(newOnly.decryptUserEmail(moved)).toBe('Mixed.Case@Example.com');
  });
});
