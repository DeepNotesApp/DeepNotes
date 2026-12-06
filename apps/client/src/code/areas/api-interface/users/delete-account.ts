import { deriveDeviceUserValues } from 'src/code/areas/auth/derive-user-values';
import { clientServices } from 'src/code/services';
import { authStore } from 'src/code/stores';
import { trpcClient } from 'src/code/trpc';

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
