import type { Keyring, SymmetricKeyring } from '@stdlib/crypto';
import { createSymmetricKeyring } from '@stdlib/crypto';
import { DataLayer } from '@stdlib/crypto';
import { textToBytes } from '@stdlib/misc';
import { nanoid } from 'nanoid';
import { groupContentKeyrings } from 'src/core/computed/graph';
import {
  generateGroupValues,
  unlockGroupContentKeyring,
} from 'src/core/crypto';
import {
  assertGroupDisplayName,
  rememberSelfUserName,
} from 'src/core/self-user-name';
import { clientServices } from 'src/core/services';
import { trpcClient } from 'src/core/trpc';
import { asyncDialog } from 'src/shared/utils/misc';
import { zxcvbn } from 'src/shared/utils/zxcvbn';

const services = clientServices();

export async function createPage(input: {
  parentPageId: string;
  destGroupId: string;

  pageRelativeTitle: string;
  pageAbsoluteTitle?: string;

  createGroup?: {
    groupName: string;
    groupMemberName: string;
    groupIsPublic: boolean;
    groupPassword?: string;
  };
}) {
  let groupContentKeyring: SymmetricKeyring | undefined;

  const pageId = nanoid();

  let groupId;

  let groupCreation: Parameters<
    typeof trpcClient.pages.create.mutate
  >[0]['groupCreation'];

  if (input.createGroup != null) {
    if (input.createGroup.groupName === '') {
      throw new Error('Please enter a group name.');
    }

    assertGroupDisplayName(input.createGroup.groupMemberName);

    if (
      input.createGroup.groupPassword != null &&
      (await zxcvbn(input.createGroup.groupPassword)).score <= 2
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
      isPublic: input.createGroup.groupIsPublic,
      password:
        input.createGroup.groupPassword != null
          ? input.createGroup.groupPassword
          : undefined,
    });

    groupId = groupValues.groupId;

    groupContentKeyring = groupValues.contentKeyring;

    groupCreation = {
      groupEncryptedName: groupValues.accessKeyring.encrypt(
        textToBytes(input.createGroup.groupName),
        {
          padding: true,
          associatedData: {
            context: 'GroupName',
            groupId: groupValues.groupId,
          },
        },
      ),

      groupPasswordHash: groupValues.passwordValues?.passwordHash,

      groupIsPublic: input.createGroup.groupIsPublic,

      groupAccessKeyring: groupValues.finalAccessKeyring.wrappedValue,
      groupEncryptedInternalKeyring:
        groupValues.encryptedInternalKeyring.wrappedValue,
      groupEncryptedContentKeyring:
        groupValues.encryptedContentKeyring.wrappedValue,

      groupPublicKeyring: (groupValues.keyPair.publicKey as Keyring)
        .wrappedValue,
      groupEncryptedPrivateKeyring:
        groupValues.encryptedPrivateKeyring.wrappedValue,

      groupOwnerEncryptedName: services.keyPair.encrypt(
        textToBytes(input.createGroup.groupMemberName),
        groupValues.keyPair.publicKey,
        { padding: true },
      ),
    };
  } else {
    groupId = input.destGroupId;

    groupContentKeyring = await groupContentKeyrings()(groupId).getAsync();

    if (groupContentKeyring?.topLayer === DataLayer.Symmetric) {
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

      groupContentKeyring = await unlockGroupContentKeyring(
        groupId,
        destGroupPassword,
      );
    }
  }

  if (groupContentKeyring?.topLayer !== DataLayer.Raw) {
    throw new Error('Invalid group content keyring.');
  }

  const pageKeyring = createSymmetricKeyring();

  const pageEncryptedSymmetricKeyring = pageKeyring.wrapSymmetric(
    groupContentKeyring,
    {
      associatedData: {
        context: 'PageKeyring',
        pageId,
      },
    },
  ).wrappedValue;
  const pageEncryptedRelativeTitle = pageKeyring.encrypt(
    textToBytes(input.pageRelativeTitle),
    {
      padding: true,
      associatedData: {
        context: 'PageRelativeTitle',
        pageId,
      },
    },
  );
  const pageEncryptedAbsoluteTitle = pageKeyring.encrypt(
    textToBytes(input.pageAbsoluteTitle ?? ''),
    {
      padding: true,
      associatedData: {
        context: 'PageAbsoluteTitle',
        pageId,
      },
    },
  );

  const result = await trpcClient.pages.create.mutate({
    parentPageId: input.parentPageId,
    groupId,
    pageId,

    pageEncryptedSymmetricKeyring,
    pageEncryptedRelativeTitle,
    pageEncryptedAbsoluteTitle,

    groupCreation,
  });

  if (input.createGroup != null) {
    await rememberSelfUserName(input.createGroup.groupMemberName);
  }

  return result;
}
