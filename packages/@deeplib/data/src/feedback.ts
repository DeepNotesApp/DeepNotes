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

export interface FeedbackDigestItem {
  id: string;
  createdAt: Date;
  /** The sender's account, if there is one */
  userId: string | null;
  message: string;
  replyEmail: string | null;
  pagePath: string | null;
  userAgent: string | null;
}

/** Feedback per digest: a flood of it must not become one enormous mail */
export const FEEDBACK_DIGEST_SIZE = 50;

/**
 * Mails the maintainer the feedback that was never mailed (`notified_at` is
 * null), oldest first, in one digest. Nothing is mailed when there is none.
 *
 * The rows stay locked while the mail is sent, and only those rows are marked
 * afterwards: a run that overlaps this one skips them (no duplicate), feedback
 * that arrives meanwhile waits for the next digest (not lost), and a failed
 * mail leaves everything unmarked (sent again next time). `send` throwing
 * makes this throw.
 */
export async function sendFeedbackDigest(options: {
  knex: Knex;
  send: (items: FeedbackDigestItem[], remaining: number) => Promise<unknown>;
  size?: number;
}) {
  const { knex, send } = options;

  return knex.transaction(async (trx) => {
    const rows = await trx('feedback')
      .whereNull('notified_at')
      .orderBy('id')
      .limit(options.size ?? FEEDBACK_DIGEST_SIZE)
      .forUpdate()
      .skipLocked()
      .select(
        'id',
        'created_at',
        'user_id',
        'message',
        'reply_email',
        'page_path',
        'user_agent',
      );

    if (rows.length === 0) {
      return { sent: 0, remaining: 0 };
    }

    const ids = rows.map((row) => row.id);

    const [{ count }] = await trx('feedback')
      .whereNull('notified_at')
      .whereNotIn('id', ids)
      .count({ count: '*' });

    const remaining = Number(count);

    await send(
      rows.map((row) => ({
        id: String(row.id),
        createdAt: row.created_at,
        userId: row.user_id,
        message: row.message,
        replyEmail: row.reply_email,
        pagePath: row.page_path,
        userAgent: row.user_agent,
      })),
      remaining,
    );

    await trx('feedback').whereIn('id', ids).update({
      notified_at: trx.fn.now(),
    });

    return { sent: rows.length, remaining };
  });
}
