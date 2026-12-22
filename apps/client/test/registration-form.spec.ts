import { describe, expect, it } from 'vitest';

import { registrationFormError } from '../src/features/auth/registration-form';

const valid = {
  email: 'someone@example.com',
  password: 'correct horse battery staple',
  repeatPassword: 'correct horse battery staple',
  agreed: true,
};

describe('the registration form', () => {
  it('accepts a complete form', () => {
    expect(registrationFormError(valid)).toBeUndefined();
  });

  it.each([
    [{ email: 'someone' }, 'Email is invalid.'],
    [{ password: '', repeatPassword: '' }, 'Please choose a password.'],
    [{ repeatPassword: 'something else' }, 'Passwords do not match.'],
    [
      { agreed: false },
      'You must agree to the Terms of Service and Privacy Policy.',
    ],
  ])('refuses %o', (change, message) => {
    expect(registrationFormError({ ...valid, ...change })).toBe(message);
  });

  it('waits for the bot check, when the app has one', () => {
    const check = { token: null, unavailable: false };

    expect(registrationFormError({ ...valid, check })).toMatch('wait');
    expect(
      registrationFormError({
        ...valid,
        check: { ...check, unavailable: true },
      }),
    ).toMatch('could not load');
    expect(
      registrationFormError({ ...valid, check: { ...check, token: 't' } }),
    ).toBeUndefined();
  });
});
