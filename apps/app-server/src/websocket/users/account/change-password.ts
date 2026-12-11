import { UserModel } from '@deeplib/db';
import { cipherContext } from '@deeplib/misc';
import {
  createPrivateKeyring,
  createSymmetricKeyring,
  encodePasswordHash,
  getPasswordHashValues,
} from '@stdlib/crypto';
import { TRPCError } from '@trpc/server';
import {
  decryptUserRehashedLoginHash,
  derivePasswordValues,
  encryptUserRehashedLoginHash,
} from 'src/utils/crypto';
import { invalidateAllSessions } from 'src/utils/sessions';
import type { StepOpts, WebsocketRoutes } from 'src/utils/websocket-endpoints';
import {
  createWebsocketEndpoint,
  defineStep,
} from 'src/utils/websocket-endpoints';
import { valueBytes } from 'src/utils/zod-bytes';
import { z } from 'zod';

export const changePasswordStep1Input = z.object({
  oldLoginHash: valueBytes(),
});

export const changePasswordStep2Input = z.object({
  newLoginHash: valueBytes(),

  newEncryptedPrivateKeyring: valueBytes(),
  newEncryptedSymmetricKeyring: valueBytes(),
});

// The steps share nothing
type State = Record<string, never>;

export function registerUsersChangePassword(routes: WebsocketRoutes) {
  createWebsocketEndpoint<z.infer<typeof changePasswordStep1Input>, State>({
    routes,
    url: '/trpc/users.account.changePassword',

    async lockCommunication({ ctx, communicate }) {
      await ctx.usingLocks([`user-lock:${ctx.userId}`], (signals) =>
        communicate({}, signals),
      );
    },

    steps: [
      defineStep(changePasswordStep1Input, changePasswordStep1),
      defineStep(changePasswordStep2Input, changePasswordStep2),
    ],
  });
}

export async function changePasswordStep1({
  ctx,
  input,
}: StepOpts<typeof changePasswordStep1Input, State>) {
  // Assert correct old password

  await ctx.assertCorrectUserPassword({
    userId: ctx.userId,
    loginHash: input.oldLoginHash,
  });

  // Assert non-demo account

  await ctx.assertNonDemoAccount({ userId: ctx.userId });

  // Get user data

  const user = await UserModel.query().findById(ctx.userId).select(
    'encrypted_rehashed_login_hash',

    'encrypted_symmetric_keyring',
    'encrypted_private_keyring',
  );

  if (user == null) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'User not found.',
    });
  }

  // Get password values

  const passwordHashValues = getPasswordHashValues(
    decryptUserRehashedLoginHash(user.encrypted_rehashed_login_hash),
  );

  const passwordValues = derivePasswordValues({
    password: input.oldLoginHash,
    salt: passwordHashValues.saltBytes,
  });

  // Return old encrypted keyrings

  return {
    encryptedPrivateKeyring: createPrivateKeyring(
      user.encrypted_private_keyring,
    ).unwrapSymmetric(passwordValues.key, {
      associatedData: cipherContext('UserEncryptedPrivateKeyring', {
        userId: ctx.userId,
      }),
    }).wrappedValue,
    encryptedSymmetricKeyring: createSymmetricKeyring(
      user.encrypted_symmetric_keyring,
    ).unwrapSymmetric(passwordValues.key, {
      associatedData: cipherContext('UserEncryptedSymmetricKeyring', {
        userId: ctx.userId,
      }),
    }).wrappedValue,
  };
}

export async function changePasswordStep2({
  ctx,
  input,
}: StepOpts<typeof changePasswordStep2Input, State>) {
  return await ctx.dataAbstraction.transaction(async (dtrx) => {
    const passwordValues = derivePasswordValues({
      password: input.newLoginHash,
    });

    await ctx.dataAbstraction.patch(
      'user',
      ctx.userId,
      {
        encrypted_rehashed_login_hash: encryptUserRehashedLoginHash(
          encodePasswordHash(passwordValues.hash, passwordValues.salt, 2, 32),
        ),

        encrypted_private_keyring: createPrivateKeyring(
          input.newEncryptedPrivateKeyring,
        ).wrapSymmetric(passwordValues.key, {
          associatedData: cipherContext('UserEncryptedPrivateKeyring', {
            userId: ctx.userId,
          }),
        }).wrappedValue,
        encrypted_symmetric_keyring: createSymmetricKeyring(
          input.newEncryptedSymmetricKeyring,
        ).wrapSymmetric(passwordValues.key, {
          associatedData: cipherContext('UserEncryptedSymmetricKeyring', {
            userId: ctx.userId,
          }),
        }).wrappedValue,
      },
      { dtrx },
    );

    await invalidateAllSessions(ctx.dataAbstraction, ctx.userId, { dtrx });
  });
}
