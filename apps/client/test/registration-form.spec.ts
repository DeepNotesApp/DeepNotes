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
    [{ email: '' }, 'email', /enter your email/],
    [{ email: 'someone' }, 'email', /not a valid email/],
    [{ password: '', repeatPassword: '' }, 'password', /choose a password/],
    [{ repeatPassword: 'other' }, 'repeat-password', /do not match/],
    [{ agreed: false }, 'agree', /must agree/],
  ])('refuses %o, and says at which field', (change, field, message) => {
    expect(registrationFormError({ ...valid, ...change })).toEqual({
      field,
      message: expect.stringMatching(message),
    });
  });

  it('waits for the bot check, when the app has one', () => {
    const check = { token: null, unavailable: false };

    expect(registrationFormError({ ...valid, check })?.message).toMatch('wait');
    expect(
      registrationFormError({
        ...valid,
        check: { ...check, unavailable: true },
      })?.message,
    ).toMatch('could not load');
    expect(
      registrationFormError({ ...valid, check: { ...check, token: 't' } }),
    ).toBeUndefined();
  });
});
