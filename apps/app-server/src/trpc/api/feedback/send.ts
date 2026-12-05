import { consumeRateLimit } from '@deeplib/data';
import { MAIL_FROM, sendMail } from '@deeplib/mail';
import { mainLogger } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import { once } from 'lodash';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { optionalAuthProcedure } from 'src/trpc/helpers';
import { getClientIp } from 'src/utils/client-ip';
import { z } from 'zod';

export const FEEDBACK_MAX_LENGTH = 5000;
export const FEEDBACKS_PER_HOUR = 5;
export const FEEDBACK_WINDOW_SECONDS = 60 * 60;

const baseProcedure = optionalAuthProcedure.input(
  z.object({
    message: z.string().trim().min(1).max(FEEDBACK_MAX_LENGTH),
  }),
);

export const sendFeedbackProcedure = once(() =>
  baseProcedure.mutation(sendFeedback),
);

function _escapeHtml(text: string) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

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
      `feedback:${sender ?? `ip:${getClientIp(ctx.req)}`}`,
      FEEDBACKS_PER_HOUR,
      FEEDBACK_WINDOW_SECONDS,
    ))
  ) {
    throw new TRPCError({
      code: 'TOO_MANY_REQUESTS',
      message: 'You have sent a lot of feedback lately. Try again later.',
    });
  }

  // Development and tests run without a mail provider

  if (process.env.SEND_EMAILS === 'false') {
    mainLogger.sub('sendFeedback').info('Feedback received (not mailed).');

    return;
  }

  const from = ctx.userId != null ? `User ${ctx.userId}` : 'A visitor';

  await sendMail({
    from: MAIL_FROM,
    to: [MAIL_FROM.email],
    subject: 'DeepNotes feedback',
    // The message is untrusted text, so it must never be read as markup
    html: `
      <p>${_escapeHtml(from)} sent feedback:</p>
      <div style="white-space: pre-wrap">${_escapeHtml(input.message)}</div>
    `,
    text: `${from} sent feedback:\n\n${input.message}`,
  });
}
