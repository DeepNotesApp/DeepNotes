import type { Knex } from 'knex';

/**
 * Counts for judging whether DeepNotes grows, read-only, and nothing about anyone: no id, no
 * email, no name leaves this file. The pure part (`formatUsageReport`) and the one query
 * (`readUsage`) are apart so the first can be checked with made-up people.
 *
 * "Came back" is as much as the server can know without a tracker: the last time the person
 * opened a page (`group_members.last_activity_date`, set when a page is opened) or a session
 * of theirs was renewed (`sessions.last_refresh_date`, kept about two weeks after it ends).
 * It is a floor, not a count of visits. Days and weeks are UTC, a week starts on Monday.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Accounts older than this belong to the old app, which the maintainer says had serious
 * problems that are fixed now: its retention judges the old app, not the new one. The report
 * measures from here on, and says so.
 */
export const DEFAULT_COHORT_START = new Date('2026-12-01T00:00:00Z');

export interface UsagePerson {
  createdAt: Date;
  /** Never before `createdAt` */
  lastSeen: Date;
  ref: string | null;
  heardFrom: string | null;
  /** The plan in the database. Stripe is the truth: `check-stripe` compares them */
  pro: boolean;
  /** Pages of the personal group besides the first one, not in the trash */
  extraPages: number;
}

export interface Usage {
  /** Verified, real accounts */
  people: UsagePerson[];
  /** The test identity of the daily check of the live site: left out of every number */
  canary: number;
  /** Signed up, link still valid, not verified yet */
  awaitingVerification: number;
}

/** One pass over the tables, reading only. */
export async function readUsage(
  knex: Knex,
  now: Date = new Date(),
): Promise<Usage> {
  const rows = (
    await knex.raw(`
      SELECT
        u.creation_date,
        u.signup_ref,
        u.signup_heard_from,
        u.plan,
        GREATEST(u.creation_date, m.seen, s.seen) AS last_seen,
        COALESCE(pc.n, 0)::int AS pages
      FROM public.users u
      LEFT JOIN (
        SELECT user_id, max(last_activity_date) AS seen
        FROM public.group_members GROUP BY user_id
      ) m ON m.user_id = u.id
      LEFT JOIN (
        SELECT user_id, max(last_refresh_date) AS seen
        FROM public.sessions GROUP BY user_id
      ) s ON s.user_id = u.id
      LEFT JOIN (
        SELECT g.user_id, count(*) AS n
        FROM public.pages p
        JOIN public.groups g ON g.id = p.group_id AND g.user_id IS NOT NULL
        WHERE p.permanent_deletion_date IS NULL
        GROUP BY g.user_id
      ) pc ON pc.user_id = u.id
      WHERE u.email_verified AND NOT u.is_canary
    `)
  ).rows as {
    creation_date: Date;
    signup_ref: string | null;
    signup_heard_from: string | null;
    plan: string;
    last_seen: Date;
    pages: number;
  }[];

  const [{ canary }] = (
    await knex.raw(
      'SELECT count(*)::int AS canary FROM public.users WHERE is_canary',
    )
  ).rows as { canary: number }[];

  const [{ awaiting }] = (
    await knex.raw(
      `SELECT count(*)::int AS awaiting FROM public.users
       WHERE NOT email_verified AND NOT is_canary AND email_verification_expiration_date > ?`,
      [now],
    )
  ).rows as { awaiting: number }[];

  return {
    people: rows.map((row) => ({
      createdAt: row.creation_date,
      lastSeen: row.last_seen,
      ref: row.signup_ref,
      heardFrom: row.signup_heard_from,
      pro: row.plan === 'pro',
      extraPages: Math.max(row.pages - 1, 0),
    })),
    canary,
    awaitingVerification: awaiting,
  };
}

// ---------------------------------------------------------------------------

const isoDay = (date: Date) => date.toISOString().slice(0, 10);

/** The Monday (UTC) of the week a date falls in */
export function weekStart(date: Date) {
  const day = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );

  // Sunday is 0: it belongs to the week that began six days earlier
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));

  return isoDay(day);
}

/** Last seen at least this long after signing up */
const backAfter = (person: UsagePerson, days: number) =>
  person.lastSeen.getTime() >= person.createdAt.getTime() + days * DAY_MS;

/** Only people old enough for the question can answer it: a week-old account cannot have come back after 28 days */
const oldEnough = (person: UsagePerson, days: number, now: Date) =>
  person.createdAt.getTime() <= now.getTime() - days * DAY_MS;

type Measure = (people: readonly UsagePerson[]) => string;

const count = (
  people: readonly UsagePerson[],
  test: (person: UsagePerson) => boolean,
) => people.filter(test).length;

/** "3 / 8": did it, out of those old enough to judge; "-" when nobody is */
function back(days: number, now: Date): Measure {
  return (people) => {
    const judged = people.filter((person) => oldEnough(person, days, now));

    return judged.length === 0
      ? '-'
      : `${count(judged, (person) => backAfter(person, days))} / ${
          judged.length
        }`;
  };
}

function group(
  people: readonly UsagePerson[],
  key: (person: UsagePerson) => string,
) {
  const groups = new Map<string, UsagePerson[]>();

  for (const person of people) {
    groups.set(key(person), [...(groups.get(key(person)) ?? []), person]);
  }

  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
}

const table = (head: string[], rows: (string | number)[][]) =>
  [head, head.map(() => '---'), ...rows]
    .map((row) => `| ${row.join(' | ')} |`)
    .join('\n');

export function formatUsageReport(input: {
  usage: Usage;
  now: Date;
  /** Accounts created before this are not in the tables by cohort */
  cohortStart?: Date;
}) {
  const { usage, now } = input;
  const cohortStart = input.cohortStart ?? DEFAULT_COHORT_START;

  const all = usage.people;
  const cohort = all.filter((person) => person.createdAt >= cohortStart);
  const active7 = (person: UsagePerson) =>
    person.lastSeen.getTime() >= now.getTime() - 7 * DAY_MS;

  const columns: [string, Measure][] = [
    ['new', (people) => String(people.length)],
    ['back after 1 day', back(1, now)],
    ['back after 7 days', back(7, now)],
    ['back after 28 days', back(28, now)],
    ['active 7d', (people) => String(count(people, active7))],
    ['made a page', (people) => String(count(people, (p) => p.extraPages > 0))],
    ['pro', (people) => String(count(people, (p) => p.pro))],
  ];

  const byKey = (
    label: string,
    key: (person: UsagePerson) => string,
    people = cohort,
  ) =>
    table(
      [label, ...columns.map(([name]) => name)],
      group(people, key).map(([name, list]) => [
        name,
        ...columns.map(([, measure]) => measure(list)),
      ]),
    );

  const lastDays = [...Array(14)].map((_, i) =>
    isoDay(new Date(now.getTime() - i * DAY_MS)),
  );

  return [
    `# DeepNotes usage ${isoDay(now)}`,
    '',
    'Counts only: no id, email or name. Verified accounts only; test identities are left out and listed apart.',
    'Days and weeks are UTC (a week starts on Monday).',
    '"Back after N days" = last seen at least N days after sign-up, shown as did / old enough to judge. Last seen is the',
    'later of a page opened and a session renewed, so it is a floor: it cannot see a visit that opened nothing,',
    'and a tab left open counts as a visit. "Made a page" = a page besides the first, in the personal group, not in the trash.',
    `The tables by cohort start on ${isoDay(
      cohortStart,
    )}: older accounts belong to the old app and say nothing about this one.`,
    '"Pro" is the plan in the database, not Stripe: run `check-stripe` before reading it as revenue.',
    '',
    `- verified accounts, ever: ${all.length} (since ${isoDay(cohortStart)}: ${
      cohort.length
    })`,
    `- active in the last 7 days (all accounts): ${count(all, active7)}`,
    `- pro (database): ${count(all, (p) => p.pro)}`,
    `- signed up, link still valid, not verified: ${usage.awaitingVerification}`,
    `- test identities (canary), not counted anywhere: ${usage.canary}`,
    '',
    '## New verified accounts, last 14 days',
    table(
      ['day', 'new'],
      lastDays.map((day) => [
        day,
        count(all, (person) => isoDay(person.createdAt) === day),
      ]),
    ),
    '',
    `## By sign-up week, since ${isoDay(cohortStart)}`,
    byKey('week of', (person) => weekStart(person.createdAt)),
    '',
    '## By ref (tag of the first link; "(none)" = no tag)',
    byKey('ref', (person) => person.ref ?? '(none)'),
    '',
    '## By "how did you hear" (their own pick; "(not said)" = left empty)',
    byKey('heard from', (person) => person.heardFrom ?? '(not said)'),
    '',
  ].join('\n');
}
