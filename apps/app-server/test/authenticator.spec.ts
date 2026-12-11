import { authenticator } from 'otplib';
import { describe, expect, it, vi } from 'vitest';

import { useAuthenticatorToken } from '../src/utils/authenticator';

const secret = authenticator.generateSecret();
const STEP_MS = 30_000;

function generateAt(offsetSteps: number) {
  const original = Date.now;
  Date.now = () => original() + offsetSteps * STEP_MS;
  try {
    return authenticator.generate(secret);
  } finally {
    Date.now = original;
  }
}

// A store that counts, as the real one does
function check(token: string, hits = new Map<string, number>()) {
  const hit = vi.fn(async (key: string) => {
    hits.set(key, (hits.get(key) ?? 0) + 1);

    return hits.get(key)!;
  });

  return useAuthenticatorToken({
    limits: { hit } as any,
    userId: 'user',
    token,
    secret,
  });
}

describe('useAuthenticatorToken', () => {
  it('accepts the current code', async () => {
    expect(await check(generateAt(0))).toBe(true);
  });

  it('accepts the codes of the neighbouring steps', async () => {
    expect(await check(generateAt(-1))).toBe(true);
    expect(await check(generateAt(1))).toBe(true);
  });

  it('refuses older and newer codes and wrong ones', async () => {
    expect(await check(generateAt(-3))).toBe(false);
    expect(await check(generateAt(3))).toBe(false);
    expect(await check('000000')).toBe(false);
  });

  it('takes a code only once', async () => {
    const hits = new Map<string, number>();
    const token = generateAt(0);

    expect(await check(token, hits)).toBe(true);
    expect(await check(token, hits)).toBe(false);
  });
});
