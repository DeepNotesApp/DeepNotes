import { decryptUserEmail } from '@deeplib/data';
import { UserModel } from '@deeplib/db';
import { checkLockSignals } from '@stdlib/locks';
import { TRPCError } from '@trpc/server';
import { once } from 'lodash';
import { authenticator } from 'otplib';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { authProcedure } from 'src/trpc/helpers';
import { limitWrongPasswords } from 'src/utils/attempts';
import { useAuthenticatorToken } from 'src/utils/authenticator';
import { decryptUserAuthenticatorSecret } from 'src/utils/crypto';
import { valueBytes } from 'src/utils/zod-bytes';
import { z } from 'zod';

const baseProcedure = authProcedure.input(
  z.object({
    loginHash: valueBytes(),

    // Asked for to show the secret again
    authenticatorToken: z
      .string()
      .regex(/^\d{6}$/)
      .optional(),
  }),
);

// A mutation, although it changes nothing: a query's input travels in the URL,
// which is logged
export const loadProcedure = once(() => baseProcedure.mutation(load));

export async function load({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedure>) {
  return await ctx.usingLocks([`user-lock:${ctx.userId}`], async (signals) => {
    // Assert correct password

    await ctx.assertCorrectUserPassword({
      userId: ctx.userId,
      loginHash: input.loginHash,
    });

    // Get user data

    const user = await UserModel.query().findById(ctx.userId).select(
      'two_factor_auth_enabled',
      'encrypted_authenticator_secret',

      'encrypted_email',
    );

    checkLockSignals(signals);

    if (user == null) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'User not found.',
      });
    }

    // Check if two-factor authentication is enabled

    if (
      !user.two_factor_auth_enabled ||
      user.encrypted_authenticator_secret == null
    ) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'Two-factor authentication is not enabled.',
      });
    }

    // Whoever has no more than the password and a session must not be able to
    // make a copy of the second factor
    const token = input.authenticatorToken;

    if (token == null) {
      return {};
    }

    // Decrypt authenticator secret

    const authenticatorSecret = decryptUserAuthenticatorSecret(
      user.encrypted_authenticator_secret,
    );

    await limitWrongPasswords(
      ctx.rateLimits,
      `authenticator-failures:${ctx.userId}`,
      async () => {
        if (
          !(await useAuthenticatorToken({
            limits: ctx.rateLimits,
            userId: ctx.userId,
            token,
            secret: authenticatorSecret,
          }))
        ) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Authenticator token is incorrect.',
          });
        }
      },
    );

    // Return 2FA infos

    return {
      secret: authenticatorSecret,
      keyUri: authenticator.keyuri(
        decryptUserEmail(user.encrypted_email),
        'DeepNotes',
        authenticatorSecret,
      ),
    };
  });
}
