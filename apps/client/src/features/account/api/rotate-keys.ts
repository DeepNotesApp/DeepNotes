import { cipherContext } from '@deeplib/misc';
import type {
  StepInput,
  StepOutput,
} from '@deepnotes/app-server/src/utils/websocket-endpoints';
import type {
  rotateKeysStep1,
  rotateKeysStep1Input,
  rotateKeysStep2,
  rotateKeysStep2Input,
} from '@deepnotes/app-server/src/websocket/users/account/rotate-keys';
import {
  createKeyring,
  createPrivateKeyring,
  createSymmetricKeyring,
  wrapKeyPair,
} from '@stdlib/crypto';
import sodium from 'libsodium-wrappers-sumo';
import { clientServices } from 'src/core/services';
import { authStore } from 'src/core/stores';
import { deriveDeviceUserValues } from 'src/features/auth/derive-user-values';
import { createWebsocketRequest } from 'src/shared/utils/websocket-requests';

const services = clientServices();

export async function rotateUserKeys(input: { password: string }) {
  // Get user email

  const email = await services.realtime.hget(
    'user',
    authStore().userId,
    'email',
  );

  // Compute derived keys

  const derivedUserValues = await deriveDeviceUserValues({
    email,
    password: input.password,
  });

  // Create websocket request

  const { promise } = createWebsocketRequest({
    url: `${process.env.APP_SERVER_URL.replaceAll(
      'http',
      'ws',
    )}/users.account.rotateKeys`,

    steps: [step1, step2, step3],
  });

  function step1(): StepInput<typeof rotateKeysStep1Input> {
    return {
      loginHash: derivedUserValues.loginHash,
    };
  }

  async function step2(
    input: StepOutput<typeof rotateKeysStep1>,
  ): Promise<StepInput<typeof rotateKeysStep2Input>> {
    const oldSymmetricKeyring = createSymmetricKeyring(
      input.userEncryptedSymmetricKeyring,
    ).unwrapSymmetric(derivedUserValues.masterKey, {
      associatedData: cipherContext('UserSymmetricKeyring', {
        userId: authStore().userId,
      }),
    });
    const oldPrivateKeyring = createPrivateKeyring(
      input.userEncryptedPrivateKeyring,
    ).unwrapSymmetric(derivedUserValues.masterKey, {
      associatedData: cipherContext('UserPrivateKeyring', {
        userId: authStore().userId,
      }),
    });
    const oldPublicKeyring = createKeyring(input.userPublicKeyring);

    const newSymmetricKeyring = oldSymmetricKeyring.addKey();

    const newRawKeyPair = sodium.crypto_box_keypair();
    const newPrivateKeyring = oldPrivateKeyring.addKey(
      newRawKeyPair.privateKey,
    );
    const newPublicKeyring = oldPublicKeyring.addKey(newRawKeyPair.publicKey);
    const newKeyPair = wrapKeyPair(newPublicKeyring, newPrivateKeyring);

    return {
      userEncryptedSymmetricKeyring: newSymmetricKeyring.wrapSymmetric(
        derivedUserValues.masterKey,
        {
          associatedData: cipherContext('UserSymmetricKeyring', {
            userId: authStore().userId,
          }),
        },
      ).wrappedValue,
      userEncryptedPrivateKeyring: newPrivateKeyring.wrapSymmetric(
        derivedUserValues.masterKey,
        {
          associatedData: cipherContext('UserPrivateKeyring', {
            userId: authStore().userId,
          }),
        },
      ).wrappedValue,
      userPublicKeyring: newPublicKeyring.wrappedValue,

      userEncryptedDefaultNote: newSymmetricKeyring.encrypt(
        oldSymmetricKeyring.decrypt(input.userEncryptedDefaultNote, {
          associatedData: cipherContext('UserDefaultNote', {
            userId: authStore().userId,
          }),
        }),
        {
          associatedData: cipherContext('UserDefaultNote', {
            userId: authStore().userId,
          }),
        },
      ),
      userEncryptedDefaultArrow: newSymmetricKeyring.encrypt(
        oldSymmetricKeyring.decrypt(input.userEncryptedDefaultArrow, {
          associatedData: cipherContext('UserDefaultArrow', {
            userId: authStore().userId,
          }),
        }),
        {
          associatedData: cipherContext('UserDefaultArrow', {
            userId: authStore().userId,
          }),
        },
      ),
      // The display name is optional: it may not have been set yet.
      userEncryptedName:
        input.userEncryptedName == null
          ? null
          : newSymmetricKeyring.encrypt(
              oldSymmetricKeyring.decrypt(input.userEncryptedName, {
                associatedData: cipherContext('UserName', {
                  userId: authStore().userId,
                }),
              }),
              {
                associatedData: cipherContext('UserName', {
                  userId: authStore().userId,
                }),
              },
            ),

      groupJoinRequests: Object.fromEntries(
        Object.entries(input.groupJoinRequests).map(
          ([groupId, { encryptedNameForUser }]) => [
            groupId,
            {
              encryptedNameForUser: newSymmetricKeyring.encrypt(
                oldSymmetricKeyring.decrypt(encryptedNameForUser, {
                  padding: true,
                  associatedData: cipherContext(
                    'GroupJoinRequestUserNameForUser',
                    { groupId, userId: authStore().userId },
                  ),
                }),
                {
                  padding: true,
                  associatedData: cipherContext(
                    'GroupJoinRequestUserNameForUser',
                    { groupId, userId: authStore().userId },
                  ),
                },
              ),
            },
          ],
        ),
      ),
      groupJoinInvitations: Object.fromEntries(
        Object.entries(input.groupJoinInvitations).map(
          ([groupId, { encryptedAccessKeyring, encryptedInternalKeyring }]) => [
            groupId,
            {
              encryptedAccessKeyring:
                encryptedAccessKeyring != null
                  ? createSymmetricKeyring(encryptedAccessKeyring)
                      .unwrapAsymmetric(oldPrivateKeyring)
                      .wrapAsymmetric(newKeyPair, newPublicKeyring).wrappedValue
                  : null,
              encryptedInternalKeyring: createSymmetricKeyring(
                encryptedInternalKeyring,
              )
                .unwrapAsymmetric(oldPrivateKeyring)
                .wrapAsymmetric(newKeyPair, newPublicKeyring).wrappedValue,
            },
          ],
        ),
      ),
      groupMembers: Object.fromEntries(
        Object.entries(input.groupMembers).map(
          ([groupId, { encryptedAccessKeyring, encryptedInternalKeyring }]) => [
            groupId,
            {
              encryptedAccessKeyring:
                encryptedAccessKeyring != null
                  ? createSymmetricKeyring(encryptedAccessKeyring)
                      .unwrapAsymmetric(oldPrivateKeyring)
                      .wrapAsymmetric(newKeyPair, newPublicKeyring).wrappedValue
                  : null,
              encryptedInternalKeyring: createSymmetricKeyring(
                encryptedInternalKeyring,
              )
                .unwrapAsymmetric(oldPrivateKeyring)
                .wrapAsymmetric(newKeyPair, newPublicKeyring).wrappedValue,
            },
          ],
        ),
      ),
    };
  }

  async function step3(_input: StepOutput<typeof rotateKeysStep2>) {
    //
  }

  return promise;
}
