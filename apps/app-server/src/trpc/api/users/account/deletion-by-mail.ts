import {
  ACCOUNT_DELETION_WAIT_DAYS,
  consumeRateLimit,
  decryptUserEmail,
  hashDeletionCode,
  hashUserEmail,
  wouldLeaveGroupOwnerless,
} from '@deeplib/data';
import { AccountDeletionModel, UserModel } from '@deeplib/db';
import {
  confirmDeletionMail,
  deletionScheduledMail,
  sendMail,
} from '@deeplib/mail';
import { addHours, isNanoID, w3cEmailRegex } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import { nanoid } from 'nanoid';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { publicProcedure } from 'src/trpc/helpers';
import { trpc } from 'src/trpc/server';
import { getClientIp, ipLimitKey } from 'src/utils/client-ip';
import { emailSubject, withMailCooldown } from 'src/utils/email-cooldown';
import { assertPassedTurnstile } from 'src/utils/turnstile';
import { z } from 'zod';

// For who cannot log in: there is no password reset. The link in the mail only
// opens a page with a button, because mail programs open links by themselves,
// and carries the code after the '#', which no server is sent.

const requestInput = publicProcedure.input(
  z.object({
    email: z
      .string()
      .regex(w3cEmailRegex)
      .transform((email) => email.toLowerCase()),
    turnstileToken: z.string().max(2048).optional(),
  }),
);
const codeInput = publicProcedure.input(
  z.object({ code: z.string().refine(isNanoID) }),
);

const MAX_REQUESTS_PER_HOUR = 10;

const confirmLink = (code: string) =>
  `${process.env.CLIENT_URL}/delete-account/confirm#${code}`;
const keepLink = (code: string) =>
  `${process.env.CLIENT_URL}/delete-account/keep#${code}`;

const invalidLink = () =>
  new TRPCError({
    code: 'BAD_REQUEST',
    message: 'This link is not valid any more.',
  });

/** Answers the same whether or not the address has an account */
export async function requestDeletion({
  ctx,
  input,
}: InferProcedureOpts<typeof requestInput>) {
  if (process.env.SEND_EMAILS === 'false') {
    throw new TRPCError({
      code: 'PRECONDITION_FAILED',
      message: 'This server does not send emails.',
    });
  }

  if (
    !(await consumeRateLimit(
      ctx.rateLimits,
      `account-deletions:${ipLimitKey(getClientIp(ctx.req))}`,
      MAX_REQUESTS_PER_HOUR,
      60 * 60,
    ))
  ) {
    throw new TRPCError({
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many requests. Please try again later.',
    });
  }

  await assertPassedTurnstile({
    token: input.turnstileToken,
    clientIp: getClientIp(ctx.req),
    unavailableMessage:
      'The check could not be done right now. Please try again later.',
  });

  // Counted apart from the other mails, so that asking for this one cannot
  // hold back somebody's verification mail
  await withMailCooldown(
    ctx.rateLimits,
    `account-deletion:${emailSubject(input.email)}`,
    async () => {
      const user = await UserModel.query()
        .where('email_hash', Buffer.from(hashUserEmail(input.email)))
        // A sign-up never verified goes by itself
        .where('email_verified', true)
        .select('id')
        .first();

      if (user != null) {
        await ctx.usingLocks([`user-lock:${user.id}`], () =>
          mailLink(user.id, input.email),
        );
      }
    },
  );
}

async function mailLink(userId: string, email: string) {
  const code = nanoid();

  await AccountDeletionModel.transaction(async (trx) => {
    const request = await AccountDeletionModel.query(trx).findById(userId);

    if (request?.delete_at != null) {
      // Already confirmed: the date stays, and the link to cancel comes again
      await AccountDeletionModel.query(trx)
        .findById(userId)
        .patch({ code_hash: hashDeletionCode(code) });
      await sendMail({
        ...deletionScheduledMail(request.delete_at, keepLink(code)),
        to: [email],
      });

      return;
    }

    await AccountDeletionModel.query(trx)
      .insert({
        user_id: userId,
        code_hash: hashDeletionCode(code),
        code_expires_at: addHours(new Date(), 1),
      })
      .onConflict('user_id')
      .merge();
    await sendMail({
      ...confirmDeletionMail(confirmLink(code), ACCOUNT_DELETION_WAIT_DAYS),
      to: [email],
    });
  });
}

/** Starts the wait, and says when it ends */
export async function confirmDeletion({
  ctx,
  input,
}: InferProcedureOpts<typeof codeInput>) {
  const found = await findRequest(input.code, 'waiting for the link');

  return await ctx.usingLocks([`user-lock:${found.user_id}`], async () => {
    if (await wouldLeaveGroupOwnerless(found.user_id)) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message:
          'This account is the only owner of a group with other members, who would be left without an owner. Write to contact@deepnotes.app and we will sort it out.',
      });
    }

    const user = await UserModel.query()
      .findById(found.user_id)
      .select('encrypted_email')
      .throwIfNotFound();

    const now = new Date();
    const deleteAt = addHours(now, ACCOUNT_DELETION_WAIT_DAYS * 24);
    const code = nanoid();

    // Without the mail there would be no way to cancel, so no mail, no deletion
    await AccountDeletionModel.transaction(async (trx) => {
      const updated = await AccountDeletionModel.query(trx)
        .where('code_hash', Buffer.from(found.code_hash))
        .whereNull('confirmed_at')
        .patch({
          code_hash: hashDeletionCode(code),
          code_expires_at: deleteAt,
          confirmed_at: now,
          delete_at: deleteAt,
        });

      if (updated !== 1) {
        throw invalidLink();
      }

      await sendMail({
        ...deletionScheduledMail(deleteAt, keepLink(code)),
        to: [decryptUserEmail(user.encrypted_email)],
      });
    });

    return { deleteAt: deleteAt.toISOString() };
  });
}

export async function cancelDeletion({
  ctx,
  input,
}: InferProcedureOpts<typeof codeInput>) {
  const found = await findRequest(input.code, 'confirmed');

  await ctx.usingLocks([`user-lock:${found.user_id}`], async () => {
    const deleted = await AccountDeletionModel.query()
      .where('code_hash', Buffer.from(found.code_hash))
      .delete();

    if (deleted !== 1) {
      throw invalidLink();
    }
  });
}

/** A code only does what the mail it came in said */
async function findRequest(
  code: string,
  state: 'waiting for the link' | 'confirmed',
) {
  const query = AccountDeletionModel.query().where(
    'code_hash',
    hashDeletionCode(code),
  );

  const request =
    state === 'confirmed'
      ? // Even past its date, as long as the account is still there
        await query.whereNotNull('confirmed_at').first()
      : await query
          .whereNull('confirmed_at')
          .where('code_expires_at', '>', new Date())
          .first();

  if (request == null) {
    throw invalidLink();
  }

  return request;
}

export const deletionByMailRouter = trpc.router({
  request: requestInput.mutation(requestDeletion),
  confirm: codeInput.mutation(confirmDeletion),
  cancel: codeInput.mutation(cancelDeletion),
});
