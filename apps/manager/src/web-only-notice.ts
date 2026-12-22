import { decryptUserEmail } from '@deeplib/data';
import type { MailOptions } from '@deeplib/mail';
import { sleep } from '@stdlib/misc';
import { appendFileSync, existsSync, readFileSync } from 'fs';
import type { Knex } from 'knex';

import { webOnlyNotice } from './web-only-notice-mail';

// A one-off mail to tell users that the desktop and mobile apps are retired

// Failing this often in a row means the provider is refusing, such as when a
// quota runs out
const MAX_CONSECUTIVE_FAILURES = 5;

/**
 * Verified users who haven't been sent the notice yet, most recently active
 * first. Test identities are left out: their mail would bounce
 */
export async function getNoticeRecipients(knex: Knex, sentLogPath: string) {
  const sent = new Set(
    existsSync(sentLogPath)
      ? readFileSync(sentLogPath, 'utf8').split('\n').filter(Boolean)
      : [],
  );

  const rows = await knex('users')
    .select('users.id', 'users.encrypted_email')
    .where('users.email_verified', true)
    .where('users.is_canary', false)
    .orderByRaw(
      `(
        select max(sessions.last_refresh_date) from sessions
        where sessions.user_id = users.id
      ) desc nulls last, users.id`,
    );

  const recipients: { userId: string; email: string }[] = [];
  const unreadableUserIds: string[] = [];

  let alreadySent = 0;

  for (const row of rows) {
    if (sent.has(row.id)) {
      alreadySent++;
      continue;
    }

    try {
      recipients.push({
        userId: row.id,
        email: decryptUserEmail(row.encrypted_email),
      });
    } catch {
      unreadableUserIds.push(row.id);
    }
  }

  return { recipients, alreadySent, unreadableUserIds };
}

/**
 * Sends the notice to up to `limit` users who haven't received it, and records
 * each success in the log, so that running it again continues where it stopped
 */
export async function sendWebOnlyNotice({
  knex,
  sentLogPath,
  limit,
  delayMs,
  send,
}: {
  knex: Knex;
  sentLogPath: string;
  limit: number;
  delayMs: number;
  send: (opts: MailOptions) => Promise<void>;
}) {
  const { recipients, unreadableUserIds } = await getNoticeRecipients(
    knex,
    sentLogPath,
  );

  let sent = 0;
  let failed = 0;
  let consecutiveFailures = 0;

  for (const { userId, email } of recipients.slice(0, limit)) {
    try {
      await send({ ...webOnlyNotice, to: [email] });
    } catch {
      failed++;

      if (++consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
        break;
      }

      continue;
    }

    appendFileSync(sentLogPath, `${userId}\n`);

    sent++;
    consecutiveFailures = 0;

    await sleep(delayMs);
  }

  return {
    sent,
    failed,
    remaining: recipients.length - sent,
    unreadable: unreadableUserIds.length,
    stoppedEarly: consecutiveFailures >= MAX_CONSECUTIVE_FAILURES,
  };
}
