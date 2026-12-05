import type { Knex } from 'knex';

import { decryptUserEmail } from './emails';

export interface FeedbackReviewMail {
  to: string;
  /** What they wrote, so that the mail says which feedback it is about */
  message: string;
  /** The maintainer's answer, if there is one */
  response?: string;
}

export type FeedbackReviewResult =
  /** Marked as read, and the sender was told */
  | { status: 'thanked'; to: string }
  /** Marked as read, but there is no address to tell the sender at */
  | { status: 'reviewed' };

/**
 * Marks a feedback as read and tells the sender, at the address they gave or
 * else at their account's, unless they sent it anonymously. Safe to repeat
 * when the mail failed: it never mails the same feedback twice.
 */
export async function reviewFeedback(options: {
  knex: Knex;
  id: string;
  response?: string;
  send: (mail: FeedbackReviewMail) => Promise<unknown>;
}): Promise<FeedbackReviewResult> {
  const { knex, id, send } = options;
  const response = options.response?.trim() || undefined;

  const row = await knex('feedback')
    .leftJoin('users', 'users.id', 'feedback.user_id')
    .where('feedback.id', id)
    .first(
      'feedback.message',
      'feedback.reply_email',
      'feedback.thanked_at',
      'feedback.response',
      'users.encrypted_email',
      'users.email_verified',
      'users.demo',
    );

  if (row == null) {
    throw new Error(`There is no feedback ${id}.`);
  }

  if (row.thanked_at != null) {
    throw new Error(`The sender of feedback ${id} was already told.`);
  }

  await knex('feedback')
    .where('id', id)
    .update({
      reviewed_at: knex.raw('coalesce(reviewed_at, now())'),
      response: response ?? row.response,
    });

  const to = findRecipient(row);

  if (to == null) {
    return { status: 'reviewed' };
  }

  await send({ to, message: row.message, response: response ?? row.response });

  await knex('feedback').where('id', id).update({ thanked_at: knex.fn.now() });

  return { status: 'thanked', to };
}

function findRecipient(row: {
  reply_email: string | null;
  encrypted_email: Buffer | null;
  email_verified: boolean | null;
  demo: boolean | null;
}) {
  if (row.reply_email != null) {
    return row.reply_email;
  }

  // Anonymous and signed-out feedback has no account behind it
  if (row.encrypted_email == null || !row.email_verified || row.demo) {
    return null;
  }

  try {
    return decryptUserEmail(row.encrypted_email);
  } catch {
    return null;
  }
}
