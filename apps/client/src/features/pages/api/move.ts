import { cipherContext } from '@deeplib/misc';
import type {
  StepInput,
  StepOutput,
} from '@deepnotes/app-server/src/utils/websocket-endpoints';
import type {
  moveStep1,
  moveStep1Input,
  moveStep2,
  moveStep2Input,
} from '@deepnotes/app-server/src/websocket/pages/move';
import type { Keyring, SymmetricKeyring } from '@stdlib/crypto';
import { DataLayer } from '@stdlib/crypto';
import { required, textToBytes } from '@stdlib/misc';
import { Y } from '@syncedstore/core';
import { groupContentKeyrings } from 'src/core/computed/graph';
import { pageKeyrings } from 'src/core/computed/graph';
import { generateGroupValues } from 'src/core/crypto';
import { unlockGroupContentKeyring } from 'src/core/group-unlock';
import { movePageCrypto } from 'src/core/page-crypto';
import {
  assertGroupDisplayName,
  rememberSelfUserName,
} from 'src/core/self-user-name';
import { clientServices } from 'src/core/services';
import { createPageDoc } from 'src/features/canvas/page-doc';
import { mainLogger } from 'src/shared/utils/logger';
import { asyncDialog } from 'src/shared/utils/misc';
import { createWebsocketRequest } from 'src/shared/utils/websocket-requests';
import { zxcvbn } from 'src/shared/utils/zxcvbn';

const services = clientServices();

export async function movePage(input: {
  pageId: string;

  destGroupId: string;
  setAsMainPage: boolean;

  groupCreation?: {
    groupName: string;
    groupMemberName: string;
    groupIsPublic: boolean;
    groupPassword?: string;
  };
}) {
  const sourceGroupId = await services.realtime.hget(
    'page',
    input.pageId,
    'group-id',
  );

  if (sourceGroupId === input.destGroupId && !input.setAsMainPage) {
    throw new Error('No changes were requested on page move.');
  }

  const { promise } = createWebsocketRequest({
    url: `${process.env.APP_SERVER_URL.replaceAll('http', 'ws')}/pages.move`,

    steps: [step1, step2, step3],
  });

  let destGroupContentKeyring: SymmetricKeyring | undefined;

  async function step1(): Promise<StepInput<typeof moveStep1Input>> {
    let destGroupId: string;

    let groupCreation: StepInput<typeof moveStep1Input>['groupCreation'];

    if (input.groupCreation != null) {
      if (input.groupCreation.groupName === '') {
        throw new Error('Please enter a group name.');
      }

      assertGroupDisplayName(input.groupCreation.groupMemberName);

      if (
        input.groupCreation.groupPassword != null &&
        (await zxcvbn(input.groupCreation.groupPassword)).score <= 2
      ) {
        await asyncDialog({
          title: 'Weak password',
          html: true,
          message:
            'Your password is relatively weak.<br/>Are you sure you want to continue?',
          style: { width: 'max-content', padding: '4px 8px' },

          focus: 'cancel',

          cancel: { label: 'No', flat: true, color: 'primary' },
          ok: { label: 'Yes', flat: true, color: 'negative' },
        });
      }

      const groupValues = await generateGroupValues({
        userKeyPair: services.keyPair,
        isPublic: input.groupCreation.groupIsPublic,
        password:
          input.groupCreation.groupPassword != null
            ? input.groupCreation.groupPassword
            : undefined,
      });

      destGroupId = groupValues.groupId;

      destGroupContentKeyring = groupValues.contentKeyring;

      const groupEncryptedName = groupValues.accessKeyring.encrypt(
        textToBytes(input.groupCreation.groupName),
        {
          padding: true,
          associatedData: cipherContext('GroupName', {
            groupId: groupValues.groupId,
          }),
        },
      );

      const groupPasswordHash = groupValues.passwordValues?.passwordHash;

      const groupEncryptedInternalKeyring =
        groupValues.encryptedInternalKeyring.wrappedValue;
      const accessKeyring = groupValues.finalAccessKeyring.wrappedValue;
      const groupEncryptedContentKeyring =
        groupValues.encryptedContentKeyring.wrappedValue;

      const groupPublicKeyring = (groupValues.keyPair.publicKey as Keyring)
        .wrappedValue;
      const groupEncryptedPrivateKeyring =
        groupValues.encryptedPrivateKeyring.wrappedValue;

      const groupOwnerEncryptedName = services.keyPair.encrypt(
        textToBytes(input.groupCreation.groupMemberName),
        groupValues.keyPair.publicKey,
        { padding: true },
      );

      groupCreation = {
        groupEncryptedName,
        groupPasswordHash,
        groupIsPublic: input.groupCreation.groupIsPublic,

        groupAccessKeyring: accessKeyring,
        groupEncryptedInternalKeyring,
        groupEncryptedContentKeyring,

        groupPublicKeyring,
        groupEncryptedPrivateKeyring,

        groupOwnerEncryptedName,
      };
    } else {
      destGroupId = input.destGroupId;

      destGroupContentKeyring =
        await groupContentKeyrings()(destGroupId).getAsync();

      if (destGroupContentKeyring?.topLayer === DataLayer.Symmetric) {
        const destGroupPassword = await asyncDialog<string>({
          title: 'Destination group password',
          message: 'Enter the destination group password:',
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

        destGroupContentKeyring = await unlockGroupContentKeyring(
          destGroupId,
          destGroupPassword,
        );
      }
    }

    if (destGroupContentKeyring?.topLayer !== DataLayer.Raw) {
      throw new Error('Invalid group content keyring.');
    }

    return {
      pageId: input.pageId,

      destGroupId: destGroupId,
      setAsMainPage: input.setAsMainPage,

      groupCreation,
    };
  }

  async function step2(
    input_: StepOutput<typeof moveStep1>,
  ): Promise<StepInput<typeof moveStep2Input>> {
    const sourceGroupId = await services.realtime.hget(
      'page',
      input.pageId,
      'group-id',
    );

    const oldPageKeyring = await pageKeyrings()(
      `${sourceGroupId}:${input.pageId}`,
    ).getAsync();

    if (oldPageKeyring?.topLayer !== DataLayer.Raw) {
      throw new Error('Invalid page keyring');
    }

    const moved = movePageCrypto({
      pageId: input.pageId,
      oldKeyring: oldPageKeyring,
      destGroupContentKeyring: required(
        destGroupContentKeyring,
        'the destination keyring from the first step',
      ),
      page: {
        encryptedRelativeTitle: input_.pageEncryptedRelativeTitle,
        encryptedAbsoluteTitle: input_.pageEncryptedAbsoluteTitle,
        encryptedUpdates: input_.pageEncryptedUpdates,
        encryptedSnapshots: input_.pageEncryptedSnapshots,
      },
      mergeUpdates: (updates) => {
        const auxDoc = createPageDoc();

        auxDoc.transact(() => {
          for (const update of updates) {
            Y.applyUpdateV2(auxDoc, update);
          }
        });

        return Y.encodeStateAsUpdateV2(auxDoc);
      },
      onUpdateError: (error) => mainLogger.error(error),
    });

    return {
      pageEncryptedSymmetricKeyring: moved.encryptedKeyring,
      pageEncryptedAbsoluteTitle: moved.encryptedAbsoluteTitle,
      pageEncryptedRelativeTitle: moved.encryptedRelativeTitle,

      pageEncryptedUpdate: moved.encryptedUpdate,
      pageEncryptedSnapshots: moved.encryptedSnapshots,
    };
  }

  async function step3(_input: StepOutput<typeof moveStep2>) {
    //
  }

  const result = await promise;

  if (input.groupCreation != null) {
    await rememberSelfUserName(input.groupCreation.groupMemberName);
  }

  return result;
}
