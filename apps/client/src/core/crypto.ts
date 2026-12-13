import { cipherContext } from '@deeplib/misc';
import type { KeyPair, SymmetricKey } from '@stdlib/crypto';
import { createKeyring } from '@stdlib/crypto';
import { createPrivateKeyring } from '@stdlib/crypto';
import { createSymmetricKeyring } from '@stdlib/crypto';
import { DataLayer } from '@stdlib/crypto';
import { wrapKeyPair } from '@stdlib/crypto';
import { wrapSymmetricKey } from '@stdlib/crypto';
import { nanoidToBytes, required } from '@stdlib/misc';
import sodium from 'libsodium-wrappers-sumo';
import { nanoid } from 'nanoid';
import { pagesStore } from 'src/core/stores';
import { mainLogger } from 'src/shared/utils/logger';
import { markRaw } from 'vue';

import { groupContentKeyrings } from './computed/graph';

const moduleLogger = mainLogger.sub('core/crypto.ts');

/** The script `public/argon2-bundled.min.js` defines this global. */
interface Argon2Global {
  hash(options: {
    pass: string | Uint8Array;
    salt: Uint8Array;
    hashLen: number;
    time: number;
    mem: number;
    parallelism: number;
    type: number;
  }): Promise<{ hash: Uint8Array }>;

  ArgonType: { Argon2id: number };
}

export async function derivePasswordValues(input: {
  password: string | Uint8Array;
  salt: Uint8Array;
}) {
  moduleLogger.info('Started key derivation');

  const argon2 = required(
    (globalThis as { argon2?: Argon2Global }).argon2,
    'the argon2 script',
  );

  const derivedKey = (
    await argon2.hash({
      pass: input.password,
      salt: input.salt,

      hashLen: 32 + 64,

      time: 8,
      mem: 32 * 1024,
      parallelism: 1,

      type: argon2.ArgonType.Argon2id,
    })
  ).hash as Uint8Array;

  moduleLogger.info('Finished key derivation');

  return {
    key: wrapSymmetricKey(derivedKey.slice(0, 32)),
    hash: derivedKey.slice(32),
  };
}

export async function deriveUserValues(input: {
  email: string;
  password: string;
  keepEmailCase?: boolean;
}) {
  // Keys are derived from the lowercase address, except for some old accounts
  // (see deriveDeviceUserValues, which knows which)
  const keepEmailCase = input.keepEmailCase ?? false;

  const emailHash = sodium.crypto_generichash(
    sodium.crypto_pwhash_SALTBYTES,
    keepEmailCase ? input.email : input.email.toLowerCase(),
  );

  const passwordValues = await derivePasswordValues({
    password: input.password,
    salt: emailHash,
  });

  return {
    masterKey: passwordValues.key,
    loginHash: passwordValues.hash,
  };
}
export function generateRandomUserKeys(
  userId: string,
  masterKey: SymmetricKey,
) {
  const rawKeyPair = sodium.crypto_box_keypair();

  const publicKeyring = createKeyring(rawKeyPair.publicKey);
  const privateKeyring = createPrivateKeyring(rawKeyPair.privateKey);

  const keyPair = wrapKeyPair(publicKeyring, privateKeyring);

  const symmetricKeyring = createSymmetricKeyring();

  return {
    // Asymmetric keys

    keyPair,
    encryptedPrivateKeyring: privateKeyring.wrapSymmetric(masterKey, {
      associatedData: cipherContext('UserPrivateKeyring', { userId }),
    }),

    // Symmetric key

    symmetricKeyring,
    encryptedSymmetricKeyring: symmetricKeyring.wrapSymmetric(masterKey, {
      associatedData: cipherContext('UserSymmetricKeyring', { userId }),
    }),
  };
}

export async function generateGroupValues(input: {
  userKeyPair: KeyPair;
  isPublic: boolean;
  password?: string;
}) {
  const groupId = nanoid();

  const accessKeyring = createSymmetricKeyring();
  const internalKeyring = createSymmetricKeyring();
  const contentKeyring = createSymmetricKeyring();

  const rawKeyPair = sodium.crypto_box_keypair();

  const publicKeyring = createKeyring(rawKeyPair.publicKey);
  const privateKeyring = createPrivateKeyring(rawKeyPair.privateKey);

  const keyPair = wrapKeyPair(publicKeyring, privateKeyring);

  // Group keyring

  let finalAccessKeyring = accessKeyring;

  if (!input.isPublic) {
    finalAccessKeyring = finalAccessKeyring.wrapAsymmetric(
      input.userKeyPair,
      input.userKeyPair.publicKey,
    );
  }

  // Internal keyring

  const encryptedInternalKeyring = internalKeyring.wrapAsymmetric(
    input.userKeyPair,
    input.userKeyPair.publicKey,
  );

  // Content keyring

  let encryptedContentKeyring = contentKeyring;

  let passwordValues;

  if (input.password != null) {
    passwordValues = await computeGroupPasswordValues(groupId, input.password);

    encryptedContentKeyring = encryptedContentKeyring.wrapSymmetric(
      passwordValues.passwordKey,
      {
        associatedData: cipherContext('GroupContentKeyringPasswordProtection', {
          groupId,
        }),
      },
    );
  }

  encryptedContentKeyring = encryptedContentKeyring.wrapSymmetric(
    accessKeyring,
    {
      associatedData: cipherContext('GroupContentKeyring', { groupId }),
    },
  );

  return {
    groupId,

    accessKeyring,
    internalKeyring,
    contentKeyring,

    finalAccessKeyring,
    encryptedInternalKeyring,
    encryptedContentKeyring,

    keyPair,
    encryptedPrivateKeyring: privateKeyring.wrapSymmetric(internalKeyring, {
      associatedData: cipherContext('GroupPrivateKeyring', { groupId }),
    }),

    passwordValues,
  };
}

export async function computeGroupPasswordValues(
  groupId: string,
  groupPassword: string,
) {
  const passwordValues = await derivePasswordValues({
    password: groupPassword,
    salt: nanoidToBytes(groupId),
  });

  return {
    passwordHash: passwordValues.hash,

    passwordKey: passwordValues.key,
  };
}

export async function unlockGroupContentKeyring(
  groupId: string,
  password: string,
) {
  // The password hash (Argon2) is the slow part: fetch the keyring meanwhile
  const [groupPasswordValues, fetchedKeyring] = await Promise.all([
    computeGroupPasswordValues(groupId, password),
    groupContentKeyrings()(groupId).getAsync(),
  ]);

  let groupContentKeyring = fetchedKeyring;

  if (groupContentKeyring == null) {
    throw new Error('Group content keyring was not found.');
  }

  if (groupContentKeyring.topLayer === DataLayer.Symmetric) {
    try {
      groupContentKeyring = groupContentKeyring.unwrapSymmetric(
        groupPasswordValues.passwordKey,
        {
          associatedData: cipherContext(
            'GroupContentKeyringPasswordProtection',
            { groupId },
          ),
        },
      );
    } catch {
      throw new Error('Password is incorrect.');
    }

    // Only once it proved right. Raw: a key is no state to watch inside
    pagesStore().groupPasswordKeys[groupId] = markRaw(
      groupPasswordValues.passwordKey,
    );
  }

  return groupContentKeyring;
}
