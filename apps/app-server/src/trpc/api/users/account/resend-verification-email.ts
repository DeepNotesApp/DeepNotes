import { hashUserEmail } from '@deeplib/data';
import { UserModel } from '@deeplib/db';
import { addHours, w3cEmailRegex } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import { once } from 'lodash';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { publicProcedure } from 'src/trpc/helpers';
import { emailSubject, withMailCooldown } from 'src/utils/email-cooldown';
import { z } from 'zod';

import { sendRegistrationEmail } from './register';

const baseProcedure = publicProcedure.input(
  z.object({
    email: z
      .string()
      .regex(w3cEmailRegex)
      .transform((email) => email.toLowerCase()),
  }),
);

export const resendVerificationEmailProcedure = once(() =>
  baseProcedure.mutation(resendVerificationEmail),
);

export async function resendVerificationEmail({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedure>) {
  // Get user

  const user = await UserModel.query()
    .where('email_hash', Buffer.from(hashUserEmail(input.email)))
    .select('id', 'email_verified', 'email_verification_code')
    .first();

  // Check if user already exists

  if (user == null) {
    throw new TRPCError({
      message: 'User not found.',
      code: 'NOT_FOUND',
    });
  }

  // User already exists, check if email is verified

  if (user.email_verified) {
    throw new TRPCError({
      message: 'Email already registered.',
      code: 'CONFLICT',
    });
  }

  // Send email

  await withMailCooldown(
    ctx.rateLimits,
    emailSubject(input.email),
    async () => {
      // The link lasts an hour from the mail it is in: it may be long expired
      await UserModel.query()
        .findById(user.id)
        .patch({
          email_verification_expiration_date: addHours(new Date(), 1),
        });

      await sendRegistrationEmail({
        email: input.email,
        emailVerificationCode: user.email_verification_code,
      });
    },
  );
}
