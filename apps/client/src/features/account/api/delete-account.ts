import { clientServices } from 'src/core/services';
import { authStore } from 'src/core/stores';
import { trpcClient } from 'src/core/trpc';
import { deriveDeviceUserValues } from 'src/features/auth/derive-user-values';

const services = clientServices();

export async function deleteAccount(input: { password: string }) {
  const email = await services.realtime.hget(
    'user',
    authStore().userId,
    'email',
  );
  const derivedUserValues = await deriveDeviceUserValues({
    email,
    password: input.password,
  });

  await trpcClient.users.account.delete.mutate({
    loginHash: derivedUserValues.loginHash,
  });
}
