import type { Knex } from 'knex';

/**
 * Uptime and cron monitors only see that the site answers: when registration
 * itself breaks, nothing else says so. A silence is told by the sign-ups that
 * were completed, which also needs the verification mail to arrive.
 */

/** This many days without a sign-up is worth a look */
export const SIGNUP_SILENCE_DAYS = 4;
/** And while it lasts, it is said again this often */
const REPEAT_DAYS = 7;
/**
 * A site with fewer sign-ups than this in the 30 days before the last one can
 * go quiet for days by chance: it is told nothing
 */
export const SIGNUPS_FOR_AN_ALERT = 20;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * How many whole days it has been since the last sign-up, on the days that
 * should be reported; otherwise undefined. To be asked once a day.
 */
export async function signupSilenceToReport(
  knex: Knex,
  options?: { now?: Date },
) {
  // The test identity of the daily check of the live site signed up once, long ago: counting it
  // would only ever make a quiet week look less quiet
  const signups = () =>
    knex('users').where('email_verified', true).where('is_canary', false);

  const newest = await signups()
    .max<{ date: Date | null }[]>('creation_date as date')
    .then(([row]) => row?.date);

  if (newest == null) {
    return undefined;
  }

  const days = Math.floor(
    ((options?.now ?? new Date()).getTime() - newest.getTime()) / DAY_MS,
  );

  if (
    days < SIGNUP_SILENCE_DAYS ||
    (days - SIGNUP_SILENCE_DAYS) % REPEAT_DAYS !== 0
  ) {
    return undefined;
  }

  const [before] = await signups()
    .where('creation_date', '>', new Date(newest.getTime() - 30 * DAY_MS))
    .count<{ count: string }[]>('* as count');

  return Number(before?.count) >= SIGNUPS_FOR_AN_ALERT ? days : undefined;
}
