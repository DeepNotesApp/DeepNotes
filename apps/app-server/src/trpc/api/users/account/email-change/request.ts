import { encryptUserEmail, hashUserEmail } from '@deeplib/data';
import { UserModel } from '@deeplib/db';
import { emailChangeMail, sendMail } from '@deeplib/mail';
import { padZeroes } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import { randomInt } from 'crypto';
import { once } from 'lodash';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { authProcedure } from 'src/trpc/helpers';
import { withMailCooldown } from 'src/utils/email-cooldown';
import { valueBytes } from 'src/utils/zod-bytes';
import { z } from 'zod';

const baseProcedure = authProcedure.input(
  z.object({
    oldLoginHash: valueBytes(),

    newEmail: z
      .string()
      .email()
      .transform((email) => email.toLowerCase()),
  }),
);

export const requestProcedure = once(() => baseProcedure.mutation(request));

export async function request({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedure>) {
  return await ctx.usingLocks([`user-lock:${ctx.userId}`], async () => {
    // Assert correct password

    await ctx.assertCorrectUserPassword({
      userId: ctx.userId,
      loginHash: input.oldLoginHash,
    });

    // Assert non-demo account

    await ctx.assertNonDemoAccount({ userId: ctx.userId });

    const emailVerificationCode = padZeroes(randomInt(0, 1000000), 6);

    // Before the address is looked up, so that asking which addresses have an
    // account is limited too
    await withMailCooldown(ctx.rateLimits, ctx.userId, async () => {
      await ctx.dataAbstraction.transaction(async (dtrx) => {
        // Check email in use

        if (
          (await UserModel.query(dtrx.trx)
            .where('email_hash', Buffer.from(hashUserEmail(input.newEmail)))
            .select(1)
            .first()) != null
        ) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Email is already in use',
          });
        }

        await ctx.dataAbstraction.patch(
          'user',
          ctx.userId,
          {
            encrypted_new_email: encryptUserEmail(input.newEmail),
            email_verification_code: emailVerificationCode,
          },
          { dtrx },
        );
      });

      // Send verification email, once the code is stored

      if (process.env.SEND_EMAILS !== 'false') {
        await sendMail({
          ...emailChangeMail(emailVerificationCode),
          to: [input.newEmail],
        });
      }
    });

    if (process.env.SEND_EMAILS === 'false') {
      return { emailVerificationCode };
    }
  });
}
