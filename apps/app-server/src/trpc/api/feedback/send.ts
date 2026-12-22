import { consumeRateLimit, modelSqlRunner } from '@deeplib/data';
import { maxFeedbackLength } from '@deeplib/misc';
import { mainLogger } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import { once } from 'lodash';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { optionalAuthProcedure } from 'src/trpc/helpers';
import { getClientIp, ipLimitKey } from 'src/utils/client-ip';
import { turnstileSecret, verifyTurnstile } from 'src/utils/turnstile';
import { z } from 'zod';

export const FEEDBACKS_PER_HOUR = 5;
export const FEEDBACK_WINDOW_SECONDS = 60 * 60;

const baseProcedure = optionalAuthProcedure.input(
  z.object({
    message: z.string().trim().min(1).max(maxFeedbackLength),
    // Where to answer a visitor; optional, and only as trustworthy as the sender.
    // Ignored from signed-in senders, who are answered at their account's
    replyEmail: z.string().trim().email().max(320).optional(),
    // The route the sender was on, to tell what they were looking at
    pagePath: z.string().trim().max(300).optional(),
    // Signed-in senders may leave their account out of it
    anonymous: z.boolean().optional(),
    // Visitors who are not signed in prove they are people (see Turnstile)
    turnstileToken: z.string().max(2048).optional(),
  }),
);

export const sendFeedbackProcedure = once(() =>
  baseProcedure.mutation(sendFeedback),
);

export async function sendFeedback({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedure>) {
  // The menu is also shown to visitors who are not signed in, so the limit is
  // per account when there is one and per network address otherwise

  const sender = ctx.userId != null ? `user:${ctx.userId}` : null;

  if (
    !(await consumeRateLimit(
      ctx.rateLimits,
      `feedback:${sender ?? `ip:${ipLimitKey(getClientIp(ctx.req))}`}`,
      FEEDBACKS_PER_HOUR,
      FEEDBACK_WINDOW_SECONDS,
    ))
  ) {
    throw new TRPCError({
      code: 'TOO_MANY_REQUESTS',
      message: 'You have sent a lot of feedback lately. Try again later.',
    });
  }

  // Signed-in senders are known and limited by their account. The check comes
  // after the rate limit, so that bots can't make us ask Cloudflare endlessly.

  const secret = turnstileSecret();

  if (ctx.userId == null && secret != null) {
    const result = await verifyTurnstile({
      secret,
      token: input.turnstileToken,
      clientIp: getClientIp(ctx.req),
    });

    if (result === 'failed') {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'The check was not passed. Please try again.',
      });
    }

    if (result === 'unavailable') {
      mainLogger.sub('sendFeedback').error('Turnstile could not be reached.');

      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message:
          'The check could not be done right now. Try again later, or sign in.',
      });
    }
  }

  // Stored, to be mailed later in the digest

  const anonymous = input.anonymous === true;
  const userId = anonymous ? null : ctx.userId ?? null;

  const userAgent = anonymous
    ? ''
    : String(ctx.req.headers['user-agent'] ?? '').slice(0, 300);

  const rows = await modelSqlRunner(
    `INSERT INTO public.feedback
       (user_id, message, reply_email, page_path, user_agent)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [
      userId,
      input.message,
      // Not from a signed-in sender: an address would name an anonymous one
      ctx.userId == null ? input.replyEmail ?? null : null,
      input.pagePath ?? null,
      userAgent === '' ? null : userAgent,
    ],
  );

  // The maintainer gets it in the daily digest of the scheduler Worker: rows
  // with a null `notified_at` are the ones not mailed yet. Nothing is mailed
  // from here, so a burst of feedback can't become a burst of mail.

  mainLogger.sub('sendFeedback').info(`Feedback ${rows[0].id} stored.`);
}
