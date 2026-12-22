import { w3cEmailRegex } from '@stdlib/misc';

/** What is wrong with the registration form, apart from how strong the password is. */
export function registrationFormError(input: {
  email: string;
  password: string;
  repeatPassword: string;
  agreed: boolean;
  /** The bot check, when the app has one */
  check?: { token: string | null; unavailable: boolean };
}): string | undefined {
  if (!w3cEmailRegex.test(input.email)) {
    return 'Email is invalid.';
  }

  if (input.password === '') {
    return 'Please choose a password.';
  }

  if (input.password !== input.repeatPassword) {
    return 'Passwords do not match.';
  }

  if (!input.agreed) {
    return 'You must agree to the Terms of Service and Privacy Policy.';
  }

  if (input.check != null && input.check.token == null) {
    return input.check.unavailable
      ? 'The check that keeps bots out could not load. Allow challenges.cloudflare.com and reload the page.'
      : 'Please wait for the check above the button to finish.';
  }
}
