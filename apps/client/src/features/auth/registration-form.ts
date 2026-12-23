import { w3cEmailRegex } from '@stdlib/misc';

/** The ids of the form's controls, for the ones that can be wrong */
export type RegistrationField =
  | 'email'
  | 'password'
  | 'repeat-password'
  | 'agree';

export interface RegistrationFormError {
  message: string;
  /** Where to show it; the bot check has no field */
  field?: RegistrationField;
}

/** What is wrong with the registration form, apart from how strong the password is. */
export function registrationFormError(input: {
  email: string;
  password: string;
  repeatPassword: string;
  agreed: boolean;
  /** The bot check, when the app has one */
  check?: { token: string | null; unavailable: boolean };
}): RegistrationFormError | undefined {
  if (input.email === '') {
    return { field: 'email', message: 'Please enter your email address.' };
  }

  if (!w3cEmailRegex.test(input.email)) {
    return { field: 'email', message: 'This is not a valid email address.' };
  }

  if (input.password === '') {
    return { field: 'password', message: 'Please choose a password.' };
  }

  if (input.password !== input.repeatPassword) {
    return { field: 'repeat-password', message: 'Passwords do not match.' };
  }

  if (!input.agreed) {
    return {
      field: 'agree',
      message: 'You must agree to the Terms of Service and Privacy Policy.',
    };
  }

  if (input.check != null && input.check.token == null) {
    return {
      message: input.check.unavailable
        ? 'The check that keeps bots out could not load. Allow challenges.cloudflare.com and reload the page.'
        : 'Please wait for the check above the button to finish.',
    };
  }
}
