import { UserModel } from '@deeplib/db';
import { isNanoID } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import { once } from 'lodash';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { publicProcedure } from 'src/trpc/helpers';
import { verifiedEmailPatch } from 'src/utils/users';
import { z } from 'zod';

const baseProcedure = publicProcedure.input(
  z.object({
    emailVerificationCode: z.string().refine(isNanoID),
  }),
);

export const verifyEmailProcedure = once(() =>
  baseProcedure.mutation(verifyEmail),
);

export async function verifyEmail({
  input,
}: InferProcedureOpts<typeof baseProcedure>) {
  if (
    (await UserModel.query()
      .whereNot('email_verified', true)
      .where('email_verification_code', input.emailVerificationCode)
      .where('email_verification_expiration_date', '>', new Date())
      .patch(verifiedEmailPatch())) !== 1
  ) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Invalid email verification code.',
    });
  }
}
