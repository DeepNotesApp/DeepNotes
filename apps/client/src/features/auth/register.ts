import { cipherContext } from '@deeplib/misc';
import type { UserRegistrationSchema } from '@deepnotes/app-server/src/utils/users';
import type { Keyring } from '@stdlib/crypto';
import { textToBytes } from '@stdlib/misc';
import { pack } from 'msgpackr';
import { nanoid } from 'nanoid';
import type { deriveUserValues } from 'src/core/crypto';
import { generateGroupValues, generateRandomUserKeys } from 'src/core/crypto';
import { sealNewPage } from 'src/core/page-crypto';
import type {
  ISerialArrowInput,
  ISerialObjectInput,
} from 'src/features/canvas/serial-format';

export async function getRegistrationValues(input: {
  derivedUserValues: Awaited<ReturnType<typeof deriveUserValues>>;
}): Promise<UserRegistrationSchema> {
  const userId = nanoid();
  const pageId = nanoid();

  const randomUserKeys = generateRandomUserKeys(
    userId,
    input.derivedUserValues.masterKey,
  );
  const groupValues = await generateGroupValues({
    userKeyPair: randomUserKeys.keyPair,
    isPublic: false,
  });

  // The first page, like any other, has its keyring wrapped by the group's:
  // the server must not be able to read it
  const page = sealNewPage({
    pageId,
    groupContentKeyring: groupValues.contentKeyring,
    relativeTitle: textToBytes('Main page'),
    absoluteTitle: textToBytes(''),
  });

  return {
    userId,
    groupId: groupValues.groupId,
    pageId,

    userPublicKeyring: (randomUserKeys.keyPair.publicKey as Keyring)
      .wrappedValue,
    userEncryptedPrivateKeyring:
      randomUserKeys.encryptedPrivateKeyring.wrappedValue,

    userEncryptedSymmetricKeyring:
      randomUserKeys.encryptedSymmetricKeyring.wrappedValue,

    // The display name is asked for on demand, when the user creates or joins
    // their first group.
    userEncryptedName: null,

    userEncryptedDefaultNote: randomUserKeys.symmetricKeyring.encrypt(
      pack({
        root: { noteIdxs: [0] },
        notes: [
          {
            anchor: {
              y: 0,
            },
          },
        ],
      } as ISerialObjectInput),
      {
        padding: true,
        associatedData: cipherContext('UserDefaultNote', { userId }),
      },
    ),
    userEncryptedDefaultArrow: randomUserKeys.symmetricKeyring.encrypt(
      pack({
        color: 'blue',
      } as ISerialArrowInput),
      {
        padding: true,
        associatedData: cipherContext('UserDefaultArrow', { userId }),
      },
    ),

    groupCreation: {
      groupEncryptedName: new Uint8Array(),
      groupIsPublic: false,

      groupAccessKeyring: groupValues.finalAccessKeyring.wrappedValue,
      groupEncryptedInternalKeyring:
        groupValues.encryptedInternalKeyring.wrappedValue,
      groupEncryptedContentKeyring:
        groupValues.encryptedContentKeyring.wrappedValue,

      groupPublicKeyring: (groupValues.keyPair.publicKey as Keyring)
        .wrappedValue,
      groupEncryptedPrivateKeyring:
        groupValues.encryptedPrivateKeyring.wrappedValue,

      groupOwnerEncryptedName: new Uint8Array(),
    },

    pageCreation: {
      pageEncryptedSymmetricKeyring: page.encryptedKeyring,
      pageEncryptedRelativeTitle: page.encryptedRelativeTitle,
      pageEncryptedAbsoluteTitle: page.encryptedAbsoluteTitle,
    },
  };
}
