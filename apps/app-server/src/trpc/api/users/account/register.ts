import { consumeRateLimit, hashUserEmail } from '@deeplib/data';
import { UserModel } from '@deeplib/db';
import { registrationMail, sendMail } from '@deeplib/mail';
import { required, w3cEmailRegex } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import { once } from 'lodash';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { publicProcedure } from 'src/trpc/helpers';
import { getClientIp, ipLimitKey } from 'src/utils/client-ip';
import { derivePasswordValues } from 'src/utils/crypto';
import { emailSubject, withMailCooldown } from 'src/utils/email-cooldown';
import { assertPassedTurnstile } from 'src/utils/turnstile';
import { registerUser, userRegistrationSchema } from 'src/utils/users';
import { valueBytes } from 'src/utils/zod-bytes';
import { z } from 'zod';

import { verifyEmail } from './verify-email';

const baseProcedure = publicProcedure.input(
  z
    .object({
      email: z
        .string()
        .regex(w3cEmailRegex)
        .transform((email) => email.toLowerCase()),
      loginHash: valueBytes(),

      // Where the person came from. Never a reason to refuse a registration: a value that
      // is not exactly an allowed one is stored as nothing (`registerUser` checks it again)
      signupRef: z.unknown().optional(),
      signupHeardFrom: z.unknown().optional(),

      // Proof of a person, when the app has a check (see Turnstile)
      turnstileToken: z.string().max(2048).optional(),
    })
    .merge(userRegistrationSchema()),
);

// Several people may share an address (a school, an office)
const MAX_REGISTRATIONS_PER_HOUR = 30;

export const registerProcedure = once(() => baseProcedure.mutation(register));

export async function register({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedure>) {
  // Each registration mails an address its sender chose
  if (
    !(await consumeRateLimit(
      ctx.rateLimits,
      `registrations:${ipLimitKey(getClientIp(ctx.req))}`,
      MAX_REGISTRATIONS_PER_HOUR,
      60 * 60,
    ))
  ) {
    throw new TRPCError({
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many registrations. Please try again later.',
    });
  }

  await assertPassedTurnstile({
    token: input.turnstileToken,
    clientIp: getClientIp(ctx.req),
    unavailableMessage:
      'The check could not be done right now. Please try again later.',
  });

  const emailVerificationCode = await ctx.dataAbstraction.transaction(
    async (dtrx) => {
      // Get user

      let user = await UserModel.query(dtrx.trx)
        .where('email_hash', Buffer.from(hashUserEmail(input.email)))
        .where((builder) =>
          builder
            .where('email_verified', true)
            .orWhere('email_verification_expiration_date', '>', new Date()),
        )
        .select('email_verified', 'email_verification_code')
        .first();

      // Check if user already exists

      if (user != null) {
        // User already exists, check if email is verified

        if (user.email_verified) {
          throw new TRPCError({
            message: 'Email already registered.',
            code: 'CONFLICT',
          });
        } else {
          const resendCode = user.email_verification_code;

          await withMailCooldown(
            ctx.rateLimits,
            emailSubject(input.email),
            () =>
              sendRegistrationEmail({
                email: input.email,
                emailVerificationCode: resendCode,
              }),
          );

          throw new TRPCError({
            message: 'Email awaiting verification. New email sent.',
            code: 'UNAUTHORIZED',
          });
        }
      }

      // Create user

      user = await registerUser({
        dataAbstraction: ctx.dataAbstraction,
        ...input,

        ip: getClientIp(ctx.req),
        userAgent: ctx.req.headers['user-agent'] ?? '',

        passwordValues: derivePasswordValues({ password: input.loginHash }),

        dtrx,
      });

      // Send email

      if (process.env.SEND_EMAILS !== 'false') {
        await sendRegistrationEmail({
          email: input.email,
          emailVerificationCode: user.email_verification_code,
        });
      }

      return user.email_verification_code;
    },
  );

  if (process.env.SEND_EMAILS === 'false') {
    await verifyEmail({
      ctx,
      input: {
        emailVerificationCode: required(
          emailVerificationCode,
          'the verification code of the new user',
        ),
      },
    });
  }
}

export async function sendRegistrationEmail(input: {
  email: string;
  emailVerificationCode: string | null;
}) {
  const link = `${process.env.CLIENT_URL}/verify-email/${input.emailVerificationCode}`;

  await sendMail({
    ...registrationMail(link),
    to: [input.email],
  });
}
