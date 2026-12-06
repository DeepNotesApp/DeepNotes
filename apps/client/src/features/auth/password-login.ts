import { trpcClient } from 'src/core/trpc';
import { deriveDeviceUserValues } from 'src/features/auth/derive-user-values';
import { required } from 'src/shared/utils/required';

import { login } from './login';

export async function logInWithPassword(input: {
  email: string;
  password: string;

  rememberSession: boolean;

  authenticatorToken?: string;
  rememberDevice?: boolean;

  recoveryCode?: string;
}) {
  const { password, ...loginInput } = input;

  const derivedKeys = await deriveDeviceUserValues({
    email: input.email,
    password,
    keepEmailCase: false,
  });

  // Some old accounts derived their keys from the address with its capital
  // letters, so try that too. The server knows which accounts those are.

  const caseSensitiveKeys =
    input.email === input.email.toLowerCase()
      ? undefined
      : await deriveDeviceUserValues({
          email: input.email,
          password,
          keepEmailCase: true,
        });

  const response = await trpcClient.sessions.login.mutate({
    ...loginInput,

    loginHash: derivedKeys.loginHash,
    caseSensitiveLoginHash: caseSensitiveKeys?.loginHash,
  });

  const usedKeys = response.usedCaseSensitiveLoginHash
    ? required(caseSensitiveKeys, 'the case-sensitive login keys')
    : derivedKeys;

  await login({
    ...response,

    rememberSession: input.rememberSession,

    masterKey: usedKeys.masterKey,

    caseSensitiveEmail: response.usedCaseSensitiveLoginHash
      ? input.email
      : undefined,
  });
}
