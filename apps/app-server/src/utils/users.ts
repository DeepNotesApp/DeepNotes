import type { AppDataAbstraction } from '@deeplib/data';
import { encryptUserEmail, hashUserEmail } from '@deeplib/data';
import { UserModel } from '@deeplib/db';
import {
  cipherContext,
  normalizeHeardFrom,
  normalizeSignupRef,
} from '@deeplib/misc';
import { PRO_REQUIRED_MESSAGE } from '@deeplib/misc';
import { getPasswordHashValues } from '@stdlib/crypto';
import {
  createPrivateKeyring,
  createSymmetricKeyring,
  encodePasswordHash,
} from '@stdlib/crypto';
import type { DataTransaction } from '@stdlib/data';
import { isNanoID } from '@stdlib/misc';
import { addHours } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import sodium from 'libsodium-wrappers-sumo';
import { once } from 'lodash';
import { nanoid } from 'nanoid';
import { ref } from 'objection';
import type { PasswordValues } from 'src/utils/crypto';
import { decryptUserRehashedLoginHash } from 'src/utils/crypto';
import {
  derivePasswordValues,
  encryptUserRehashedLoginHash,
} from 'src/utils/crypto';
import { createGroup } from 'src/utils/groups';
import { contentBytes, valueBytes } from 'src/utils/zod-bytes';
import { z } from 'zod';

import { groupCreationSchema } from './groups';
import { pageCreationSchema } from './pages';

export const userRegistrationSchema = once(() =>
  z.object({
    userId: z.string().refine(isNanoID),
    groupId: z.string().refine(isNanoID),
    pageId: z.string().refine(isNanoID),

    userPublicKeyring: valueBytes(),
    userEncryptedPrivateKeyring: valueBytes(),
    userEncryptedSymmetricKeyring: valueBytes(),

    userEncryptedName: valueBytes().nullable(),
    userEncryptedDefaultNote: contentBytes(),
    userEncryptedDefaultArrow: contentBytes(),

    groupCreation: groupCreationSchema(),
    pageCreation: pageCreationSchema(),
  }),
);
export type UserRegistrationSchema = z.output<
  ReturnType<typeof userRegistrationSchema>
>;

/** What proving the address changes on the account */
export const verifiedEmailPatch = () => ({
  encrypted_email: ref('encrypted_new_email'),
  encrypted_new_email: null,
  email_verified: true,
  email_verification_code: null,
  email_verification_expiration_date: null,
});

export async function registerUser(
  input: {
    dataAbstraction: AppDataAbstraction;

    ip: string;
    userAgent: string;

    email: string;

    passwordValues: PasswordValues;

    /** Where the person came from; what is not an allowed value is stored as nothing */
    signupRef?: unknown;
    signupHeardFrom?: unknown;

    dtrx?: DataTransaction;
  } & UserRegistrationSchema,
) {
  const emailVerificationCode = nanoid();

  await UserModel.query(input.dtrx?.trx)
    .where('email_hash', Buffer.from(hashUserEmail(input.email)))
    .delete();

  const userModel = {
    id: input.userId,

    encrypted_email: encryptUserEmail(input.email),
    email_hash: hashUserEmail(input.email),

    encrypted_rehashed_login_hash: encryptUserRehashedLoginHash(
      encodePasswordHash(
        input.passwordValues.hash,
        input.passwordValues.salt,
        2,
        32,
      ),
    ),

    email_verified: false,
    encrypted_new_email: encryptUserEmail(input.email),
    email_verification_code: emailVerificationCode,
    email_verification_expiration_date: addHours(new Date(), 1),

    personal_group_id: input.groupId,

    starting_page_id: input.pageId,
    recent_page_ids: [input.pageId],
    recent_group_ids: [input.groupId],

    public_keyring: input.userPublicKeyring,
    encrypted_private_keyring: createPrivateKeyring(
      input.userEncryptedPrivateKeyring,
    ).wrapSymmetric(input.passwordValues.key, {
      associatedData: cipherContext('UserEncryptedPrivateKeyring', {
        userId: input.userId,
      }),
    }).wrappedValue,
    encrypted_symmetric_keyring: createSymmetricKeyring(
      input.userEncryptedSymmetricKeyring,
    ).wrapSymmetric(input.passwordValues.key, {
      associatedData: cipherContext('UserEncryptedSymmetricKeyring', {
        userId: input.userId,
      }),
    }).wrappedValue,

    encrypted_name: input.userEncryptedName,
    encrypted_default_note: input.userEncryptedDefaultNote,
    encrypted_default_arrow: input.userEncryptedDefaultArrow,

    signup_ref: normalizeSignupRef(input.signupRef),
    signup_heard_from: normalizeHeardFrom(input.signupHeardFrom),
  } as UserModel;

  await input.dataAbstraction.insert('user', input.userId, userModel, {
    dtrx: input.dtrx,
  });

  await createGroup({
    dataAbstraction: input.dataAbstraction,

    userId: input.userId,

    groupId: input.groupId,
    groupMainPageId: input.pageId,
    groupIsPersonal: true,

    ...input.groupCreation,

    dtrx: input.dtrx,
  });

  await input.dataAbstraction.insert(
    'page',
    input.pageId,
    {
      id: input.pageId,

      encrypted_symmetric_keyring:
        input.pageCreation.pageEncryptedSymmetricKeyring,

      encrypted_relative_title: input.pageCreation.pageEncryptedRelativeTitle,
      encrypted_absolute_title: input.pageCreation.pageEncryptedAbsoluteTitle,

      group_id: input.groupId,

      free: true,
    },
    { dtrx: input.dtrx },
  );

  await input.dataAbstraction.insert(
    'user-page',
    `${input.userId}:${input.pageId}`,
    {
      user_id: input.userId,
      page_id: input.pageId,
    },
    { dtrx: input.dtrx },
  );

  return userModel;
}

export async function assertCorrectUserPassword(input: {
  userId: string;
  loginHash: Uint8Array;
}) {
  const user = await UserModel.query()
    .findById(input.userId)
    .select('encrypted_rehashed_login_hash');

  if (user?.encrypted_rehashed_login_hash == null) {
    throw new TRPCError({
      message: 'User not found.',
      code: 'NOT_FOUND',
    });
  }

  const passwordHashValues = getPasswordHashValues(
    decryptUserRehashedLoginHash(user.encrypted_rehashed_login_hash),
  );

  const passwordValues = derivePasswordValues({
    password: input.loginHash,
    salt: passwordHashValues.saltBytes,
  });

  const passwordIsCorrect = sodium.memcmp(
    passwordValues.hash,
    passwordHashValues.hashBytes,
  );

  if (!passwordIsCorrect) {
    throw new TRPCError({
      message: 'Password is incorrect.',
      code: 'BAD_REQUEST',
    });
  }
}

export async function assertUserSubscribed(input: {
  dataAbstraction: AppDataAbstraction;
  userId: string;
}) {
  if (
    (await input.dataAbstraction.hget('user', input.userId, 'plan')) !== 'pro'
  ) {
    throw new TRPCError({
      code: 'FORBIDDEN',
      message: PRO_REQUIRED_MESSAGE,
    });
  }
}
