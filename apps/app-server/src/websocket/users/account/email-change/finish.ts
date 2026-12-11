import {
  decryptUserEmail,
  encryptUserEmail,
  hashUserEmail,
} from '@deeplib/data';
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

const MAX_CODE_FAILURES = 10;

export const changeEmailStep1Input = z.object({
  oldLoginHash: valueBytes(),

  emailVerificationCode: z.string().regex(/^\d{6}$/),
});

export const changeEmailStep2Input = z.object({
  newLoginHash: valueBytes(),

  newEncryptedPrivateKeyring: valueBytes(),
  newEncryptedSymmetricKeyring: valueBytes(),
});

// The steps share nothing
type State = Record<string, never>;

export function registerUsersChangeEmailFinish(routes: WebsocketRoutes) {
  createWebsocketEndpoint<z.infer<typeof changeEmailStep1Input>, State>({
    routes,
    url: '/trpc/users.account.emailChange.finish',

    async lockCommunication({ ctx, communicate }) {
      await ctx.usingLocks([`user-lock:${ctx.userId}`], (signals) =>
        communicate({}, signals),
      );
    },

    steps: [
      defineStep(changeEmailStep1Input, changeEmailStep1),
      defineStep(changeEmailStep2Input, changeEmailStep2),
    ],
  });
}

export async function changeEmailStep1({
  ctx,
  input,
}: StepOpts<typeof changeEmailStep1Input, State>) {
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

    'email_verification_code',

    'encrypted_symmetric_keyring',
    'encrypted_private_keyring',
  );

  // The code is short, so only a few wrong guesses are allowed per day

  const failuresKey = `email-change-code-failures:${ctx.userId}`;

  if ((await ctx.rateLimits.peek(failuresKey)).count >= MAX_CODE_FAILURES) {
    throw new TRPCError({
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many invalid verification codes. Try again tomorrow.',
    });
  }

  if (user?.email_verification_code !== input.emailVerificationCode) {
    await ctx.rateLimits.hit(failuresKey, 24 * 60 * 60, true);

    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Invalid email verification code.',
    });
  }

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

export async function changeEmailStep2({
  ctx,
  input,
}: StepOpts<typeof changeEmailStep2Input, State>) {
  return await ctx.dataAbstraction.transaction(async (dtrx) => {
    const user = await UserModel.query(dtrx.trx)
      .findById(ctx.userId)
      .select('encrypted_new_email', 'customer_id');

    if (user == null) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'User not found.',
      });
    }

    if (user.encrypted_new_email == null) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'No email change requested.',
      });
    }

    const newEmail = decryptUserEmail(user.encrypted_new_email);

    const passwordValues = derivePasswordValues({
      password: input.newLoginHash,
    });

    await Promise.all([
      ctx.dataAbstraction.patch(
        'user',
        ctx.userId,
        {
          encrypted_email: encryptUserEmail(newEmail),
          email_hash: hashUserEmail(newEmail),

          encrypted_new_email: null,
          email_verification_code: null,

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
      ),

      invalidateAllSessions(ctx.dataAbstraction, ctx.userId, { dtrx }),
    ]);

    const customerId = user.customer_id;

    if (customerId != null) {
      await ctx.stripe.customers.update(customerId, {
        email: newEmail,
      });
    }
  });
}
