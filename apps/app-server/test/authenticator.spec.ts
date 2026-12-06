import { authenticator } from 'otplib';
import { describe, expect, it } from 'vitest';

import { checkAuthenticatorToken } from '../src/utils/authenticator';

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

describe('checkAuthenticatorToken', () => {
  it('accepts the current code', () => {
    expect(checkAuthenticatorToken(generateAt(0), secret)).toBe(true);
  });

  it('accepts the codes of the neighbouring steps', () => {
    expect(checkAuthenticatorToken(generateAt(-1), secret)).toBe(true);
    expect(checkAuthenticatorToken(generateAt(1), secret)).toBe(true);
  });

  it('refuses older and newer codes and wrong ones', () => {
    expect(checkAuthenticatorToken(generateAt(-3), secret)).toBe(false);
    expect(checkAuthenticatorToken(generateAt(3), secret)).toBe(false);
    expect(checkAuthenticatorToken('000000', secret)).toBe(false);
  });
});
