import { TRPCError } from '@trpc/server';
import { once } from 'lodash';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { authProcedure } from 'src/trpc/helpers';
import { forgetTrustedDevicesOf } from 'src/utils/devices';
import { valueBytes } from 'src/utils/zod-bytes';
import { z } from 'zod';

const baseProcedure = authProcedure.input(
  z.object({
    loginHash: valueBytes(),
  }),
);

export const disableProcedure = once(() => baseProcedure.mutation(disable));

export async function disable({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedure>) {
  return await ctx.usingLocks([`user-lock:${ctx.userId}`], async () => {
    return await ctx.dataAbstraction.transaction(async (dtrx) => {
      // Assert correct password

      await ctx.assertCorrectUserPassword({
        userId: ctx.userId,
        loginHash: input.loginHash,
      });

      // Check if two-factor authentication is enabled

      if (
        !(await ctx.dataAbstraction.hget(
          'user',
          ctx.userId,
          'two-factor-auth-enabled',
        ))
      ) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Two factor authentication is not enabled.',
        });
      }

      // Disable two-factor authentication

      await ctx.dataAbstraction.patch(
        'user',
        ctx.userId,
        {
          two_factor_auth_enabled: false,
          encrypted_authenticator_secret: null,
          encrypted_recovery_codes: null,
        },
        { dtrx },
      );

      // Turned on again, every device has to show the second factor anew
      await forgetTrustedDevicesOf(ctx.userId, { dtrx });
    });
  });
}
