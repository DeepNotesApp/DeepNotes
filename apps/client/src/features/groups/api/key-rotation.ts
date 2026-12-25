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
} from '@deepnotes/app-server/src/websocket/groups/rotate-keys';
import {
  createKeyring,
  createPrivateKeyring,
  createSymmetricKeyring,
  DataLayer,
} from '@stdlib/crypto';
import { objEntries, objFromEntries, required } from '@stdlib/misc';
import sodium from 'libsodium-wrappers-sumo';
import { computeGroupPasswordValues } from 'src/core/crypto';
import { rewrapPageKeyring } from 'src/core/page-crypto';
import { clientServices } from 'src/core/services';
import { asyncDialog } from 'src/shared/utils/misc';
import { createWebsocketRequest } from 'src/shared/utils/websocket-requests';

const services = clientServices();

export async function rotateGroupKeys(input: { groupId: string }) {
  const { promise } = createWebsocketRequest({
    url: `${process.env.APP_SERVER_URL.replaceAll(
      'http',
      'ws',
    )}/groups.rotateKeys`,

    steps: [step1, step2, step3],
  });

  async function step1(): Promise<StepInput<typeof rotateKeysStep1Input>> {
    return {
      groupId: input.groupId,
    };
  }

  async function step2(
    input_: StepOutput<typeof rotateKeysStep1>,
  ): Promise<StepInput<typeof rotateKeysStep2Input>> {
    return await processGroupKeyRotationValues({
      ...input_,

      groupId: input.groupId,
    });
  }

  async function step3(_input: StepOutput<typeof rotateKeysStep2>) {
    //
  }

  return promise;
}

export async function processGroupKeyRotationValues(
  input: StepOutput<typeof rotateKeysStep1> & {
    groupId: string;

    groupIsPublic?: boolean;
  },
): Promise<StepInput<typeof rotateKeysStep2Input>> {
  input.groupIsPublic ??= input.groupAccessKeyring != null;

  const oldGroupAccessKeyring =
    input.groupAccessKeyring != null
      ? createSymmetricKeyring(input.groupAccessKeyring)
      : createSymmetricKeyring(
          required(
            input.groupEncryptedAccessKeyring,
            'the encrypted access keyring',
          ),
        ).unwrapAsymmetric(services.keyPair.privateKey);
  const oldGroupInternalKeyring = createSymmetricKeyring(
    input.groupEncryptedInternalKeyring,
  ).unwrapAsymmetric(services.keyPair.privateKey);

  const oldGroupPublicKeyring = createKeyring(input.groupPublicKeyring);
  const oldGroupPrivateKeyring = createPrivateKeyring(
    input.groupEncryptedPrivateKeyring,
  ).unwrapSymmetric(oldGroupInternalKeyring, {
    associatedData: cipherContext('GroupPrivateKeyring', {
      groupId: input.groupId,
    }),
  });

  let oldGroupContentKeyring = createSymmetricKeyring(
    input.groupEncryptedContentKeyring,
  ).unwrapSymmetric(oldGroupAccessKeyring, {
    associatedData: cipherContext('GroupContentKeyring', {
      groupId: input.groupId,
    }),
  });

  let groupPasswordValues:
    | Awaited<ReturnType<typeof computeGroupPasswordValues>>
    | undefined;

  if (oldGroupContentKeyring.hasLayer(DataLayer.Symmetric)) {
    const groupPassword = await asyncDialog<string>({
      title: 'Password protection',
      message: 'Enter the group password:',
      color: 'primary',
      prompt: {
        type: 'password',
        model: '',
        filled: true,
      },
      style: {
        maxWidth: '350px',
      },
      cancel: true,
    });

    groupPasswordValues = await computeGroupPasswordValues(
      input.groupId,
      groupPassword,
    );

    try {
      oldGroupContentKeyring = oldGroupContentKeyring.unwrapSymmetric(
        groupPasswordValues.passwordKey,
        {
          associatedData: cipherContext(
            'GroupContentKeyringPasswordProtection',
            { groupId: input.groupId },
          ),
        },
      );
    } catch {
      throw new Error('Incorrect group password.');
    }
  }

  const newGroupAccessKeyring = oldGroupAccessKeyring.addKey();
  const newGroupInternalKeyring = oldGroupInternalKeyring.addKey();
  const newGroupContentKeyring = oldGroupContentKeyring.addKey();

  const newGroupRawKeypair = sodium.crypto_box_keypair();
  const newGroupPublicKeyring = oldGroupPublicKeyring.addKey(
    newGroupRawKeypair.publicKey,
  );
  const newGroupPrivateKeyring = oldGroupPrivateKeyring.addKey(
    newGroupRawKeypair.privateKey,
  );

  return {
    ...(input.groupIsPublic
      ? {
          groupAccessKeyring: newGroupAccessKeyring.wrappedValue,
        }
      : {}),
    groupEncryptedName:
      input.groupEncryptedName.length === 0
        ? new Uint8Array() // Personal group name is empty
        : newGroupAccessKeyring.encrypt(
            oldGroupAccessKeyring.decrypt(input.groupEncryptedName, {
              padding: true,
              associatedData: cipherContext('GroupName', {
                groupId: input.groupId,
              }),
            }),
            {
              padding: true,
              associatedData: cipherContext('GroupName', {
                groupId: input.groupId,
              }),
            },
          ),
    groupEncryptedContentKeyring: (groupPasswordValues != null
      ? newGroupContentKeyring.wrapSymmetric(groupPasswordValues.passwordKey, {
          associatedData: cipherContext(
            'GroupContentKeyringPasswordProtection',
            { groupId: input.groupId },
          ),
        })
      : newGroupContentKeyring
    ).wrapSymmetric(newGroupAccessKeyring, {
      associatedData: cipherContext('GroupContentKeyring', {
        groupId: input.groupId,
      }),
    }).wrappedValue,
    groupPublicKeyring: newGroupPublicKeyring.wrappedValue,
    groupEncryptedPrivateKeyring: newGroupPrivateKeyring.wrapSymmetric(
      newGroupInternalKeyring,
      {
        associatedData: cipherContext('GroupPrivateKeyring', {
          groupId: input.groupId,
        }),
      },
    ).wrappedValue,

    groupMembers: objFromEntries(
      objEntries(input.groupMembers).map(([userId, groupMember]) => [
        userId,
        {
          ...(!input.groupIsPublic
            ? {
                encryptedAccessKeyring: newGroupAccessKeyring.wrapAsymmetric(
                  services.keyPair,
                  createKeyring(groupMember.publicKeyring),
                ).wrappedValue,
              }
            : {}),
          encryptedInternalKeyring: newGroupInternalKeyring.wrapAsymmetric(
            services.keyPair,
            createKeyring(groupMember.publicKeyring),
          ).wrappedValue,

          // Empty in a personal group, whose members have no display name
          encryptedName: !groupMember.encryptedName?.length
            ? groupMember.encryptedName ?? null
            : newGroupPrivateKeyring.encrypt(
                oldGroupPrivateKeyring.decrypt(groupMember.encryptedName, {
                  padding: true,
                }),
                newGroupPublicKeyring,
                newGroupPublicKeyring,
                { padding: true },
              ),
        },
      ]),
    ),
    groupJoinInvitations: objFromEntries(
      objEntries(input.groupJoinInvitations).map(
        ([userId, groupJoinInvitation]) => [
          userId,
          {
            ...(!input.groupIsPublic
              ? {
                  encryptedAccessKeyring: newGroupAccessKeyring.wrapAsymmetric(
                    services.keyPair,
                    createKeyring(groupJoinInvitation.publicKeyring),
                  ).wrappedValue,
                }
              : {}),
            encryptedInternalKeyring: newGroupInternalKeyring.wrapAsymmetric(
              services.keyPair,
              createKeyring(groupJoinInvitation.publicKeyring),
            ).wrappedValue,

            encryptedName: newGroupPrivateKeyring.encrypt(
              oldGroupPrivateKeyring.decrypt(
                groupJoinInvitation.encryptedName,
                { padding: true },
              ),
              newGroupPublicKeyring,
              newGroupPublicKeyring,
              { padding: true },
            ),
          },
        ],
      ),
    ),
    groupJoinRequests: objFromEntries(
      objEntries(input.groupJoinRequests).map(([userId, groupJoinRequest]) => [
        userId,
        {
          encryptedName: newGroupPrivateKeyring.encrypt(
            oldGroupPrivateKeyring.decrypt(groupJoinRequest.encryptedName, {
              padding: true,
            }),
            newGroupPublicKeyring,
            newGroupPublicKeyring,
            { padding: true },
          ),
        },
      ]),
    ),

    groupPages: objFromEntries(
      objEntries(input.groupPages).map(([pageId, groupPage]) => [
        pageId,
        {
          encryptedSymmetricKeyring: rewrapPageKeyring({
            encrypted: createSymmetricKeyring(
              groupPage.encryptedSymmetricKeyring,
            ),
            oldGroupContentKeyring,
            oldGroupPrivateKeyring,
            newGroupContentKeyring,
            pageId,
          }).wrappedValue,
        },
      ]),
    ),
  };
}
