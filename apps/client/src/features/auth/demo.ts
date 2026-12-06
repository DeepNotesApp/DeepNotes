import { wrapSymmetricKey } from '@stdlib/crypto';
import sodium from 'libsodium-wrappers-sumo';
import type { deriveUserValues } from 'src/core/crypto';
import { trpcClient } from 'src/core/trpc';

import { login } from './login';
import { getRegistrationValues } from './register';

export async function enterDemo() {
  const derivedUserValues: Awaited<ReturnType<typeof deriveUserValues>> = {
    loginHash: sodium.randombytes_buf(64),
    masterKey: wrapSymmetricKey(sodium.randombytes_buf(32)),
  };

  const response = await trpcClient.sessions.startDemo.mutate(
    await getRegistrationValues({
      derivedUserValues,
    }),
  );

  await login({
    ...response,

    demo: true,
    rememberSession: false,

    masterKey: derivedUserValues.masterKey,
  });
}
