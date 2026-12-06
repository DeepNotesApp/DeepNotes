import { cipherContext } from '@deeplib/misc';
import type {
  changePasswordProcedureStep1,
  changePasswordProcedureStep2,
} from '@deepnotes/app-server/src/websocket/users/account/change-password';
import { createPrivateKeyring, createSymmetricKeyring } from '@stdlib/crypto';
import { clientServices } from 'src/core/services';
import { authStore } from 'src/core/stores';
import { deriveDeviceUserValues } from 'src/features/auth/derive-user-values';
import { createWebsocketRequest } from 'src/shared/utils/websocket-requests';

const services = clientServices();

export async function changePassword(input: {
  oldPassword: string;
  newPassword: string;
}) {
  // Get user email

  const email = await services.realtime.hget(
    'user',
    authStore().userId,
    'email',
  );

  // Compute derived keys

  const oldDerivedUserValues = await deriveDeviceUserValues({
    email,
    password: input.oldPassword,
  });

  const { promise } = createWebsocketRequest({
    url: `${process.env.APP_SERVER_URL.replaceAll(
      'http',
      'ws',
    )}/users.account.changePassword`,

    steps: [step1, step2, step3],
  });

  function step1(): (typeof changePasswordProcedureStep1)['_def']['_input_in'] {
    return {
      oldLoginHash: oldDerivedUserValues.loginHash,
    };
  }

  async function step2(
    input_: (typeof changePasswordProcedureStep1)['_def']['_output_out'],
  ): Promise<(typeof changePasswordProcedureStep2)['_def']['_input_in']> {
    const newDerivedUserValues = await deriveDeviceUserValues({
      email,
      password: input.newPassword,
    });

    // Reencrypt values

    const newEncryptedPrivateKeyring = createPrivateKeyring(
      input_.encryptedPrivateKeyring,
    )
      .unwrapSymmetric(oldDerivedUserValues.masterKey, {
        associatedData: cipherContext('UserPrivateKeyring', {
          userId: authStore().userId,
        }),
      })
      .wrapSymmetric(newDerivedUserValues.masterKey, {
        associatedData: cipherContext('UserPrivateKeyring', {
          userId: authStore().userId,
        }),
      }).wrappedValue;
    const newEncryptedSymmetricKeyring = createSymmetricKeyring(
      input_.encryptedSymmetricKeyring,
    )
      .unwrapSymmetric(oldDerivedUserValues.masterKey, {
        associatedData: cipherContext('UserSymmetricKeyring', {
          userId: authStore().userId,
        }),
      })
      .wrapSymmetric(newDerivedUserValues.masterKey, {
        associatedData: cipherContext('UserSymmetricKeyring', {
          userId: authStore().userId,
        }),
      }).wrappedValue;

    return {
      newLoginHash: newDerivedUserValues.loginHash,

      newEncryptedPrivateKeyring,
      newEncryptedSymmetricKeyring,
    };
  }

  async function step3(
    _input: (typeof changePasswordProcedureStep2)['_def']['_output_out'],
  ) {
    //
  }

  return promise;
}
