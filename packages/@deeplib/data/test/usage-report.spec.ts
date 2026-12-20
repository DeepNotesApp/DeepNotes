import { describe, expect, it } from 'vitest';

import {
  formatUsageReport,
  type Usage,
  type UsagePerson,
  weekStart,
} from '../src/usage-report';

const DAY = 24 * 60 * 60 * 1000;
// A Wednesday
const NOW = new Date('2027-01-13T12:00:00Z');
const daysAgo = (days: number) => new Date(NOW.getTime() - days * DAY);

function person(
  signedUpDaysAgo: number,
  options: Partial<UsagePerson> & { seenDaysAfterSignup?: number } = {},
): UsagePerson {
  const createdAt = daysAgo(signedUpDaysAgo);

  return {
    createdAt,
    lastSeen: new Date(
      createdAt.getTime() + (options.seenDaysAfterSignup ?? 0) * DAY,
    ),
    ref: null,
    heardFrom: null,
    pro: false,
    extraPages: 0,
    ...options,
  };
}

const usage = (people: UsagePerson[], extra: Partial<Usage> = {}): Usage => ({
  people,
  canary: 0,
  awaitingVerification: 0,
  ...extra,
});

const report = (people: UsagePerson[], extra?: Partial<Usage>) =>
  formatUsageReport({ usage: usage(people, extra), now: NOW });

/** The cells of the row called `name`, in the section whose heading starts with `section` */
function row(text: string, section: string, name: string) {
  const start = text.indexOf(`## ${section}`);

  expect(start, `a section ${section}`).toBeGreaterThanOrEqual(0);

  const body = text.slice(start).split('\n## ')[0].split('\n');
  const line = body.find((l) => l.startsWith(`| ${name} |`));

  expect(line, `a row for ${name} in ${section}`).toBeDefined();

  return line!
    .split('|')
    .slice(1, -1)
    .map((cell) => cell.trim());
}

const WEEK = 'By sign-up week';
const REF = 'By ref';
const HEARD = 'By "how did you hear"';
const DAYS = 'New verified accounts';

describe('weekStart', () => {
  it('is the Monday of the week, in UTC', () => {
    expect(weekStart(new Date('2027-01-11T00:00:00Z'))).toBe('2027-01-11');
    expect(weekStart(new Date('2027-01-13T23:59:59Z'))).toBe('2027-01-11');
    // Sunday belongs to the week before it
    expect(weekStart(new Date('2027-01-17T12:00:00Z'))).toBe('2027-01-11');
    expect(weekStart(new Date('2027-01-18T00:00:00Z'))).toBe('2027-01-18');
  });
});

describe('the usage report', () => {
  it('counts no one it was not given, and says test identities apart', () => {
    const text = report([person(1)], { canary: 2, awaitingVerification: 3 });

    expect(text).toContain('verified accounts, ever: 1');
    expect(text).toContain('test identities (canary), not counted anywhere: 2');
    expect(text).toContain('not verified: 3');
  });

  it('puts each person in the week they signed up', () => {
    // Wed 2027-01-13 now: 1 day ago is Tue 12th (week of the 11th), 9 days ago is Mon 4th
    const text = report([person(1), person(2), person(9)]);

    expect(row(text, WEEK, '2027-01-11')[1]).toBe('2');
    expect(row(text, WEEK, '2027-01-04')[1]).toBe('1');
  });

  it('shows the right fraction of those who came back, out of those old enough', () => {
    const people = [
      person(30, { seenDaysAfterSignup: 10 }),
      person(30, { seenDaysAfterSignup: 0.5 }),
      person(30),
      person(3, { seenDaysAfterSignup: 2 }),
    ];
    const text = report(people, {});
    const cells = row(text, WEEK, weekStart(daysAgo(30)));

    // new, back after 1 day, 7 days, 28 days
    expect(cells.slice(1, 5)).toEqual(['3', '1 / 3', '1 / 3', '0 / 3']);

    // The 3-day-old is too young for 7 and 28 days, and did come back after 1
    expect(row(text, WEEK, weekStart(daysAgo(3))).slice(1, 5)).toEqual([
      '1',
      '1 / 1',
      '-',
      '-',
    ]);
  });

  it('does not take a sign-up at 23:50 and a login at 00:10 for coming back', () => {
    const createdAt = new Date('2027-01-05T23:50:00Z');
    const text = report([
      { ...person(0), createdAt, lastSeen: new Date('2027-01-06T00:10:00Z') },
    ]);

    expect(row(text, WEEK, '2027-01-04')[2]).toBe('0 / 1');
  });

  it('counts a person active when last seen within seven days of now', () => {
    const text = report([
      person(30, { seenDaysAfterSignup: 24 }), // seen 6 days ago
      person(30, { seenDaysAfterSignup: 22 }), // seen 8 days ago
    ]);

    expect(text).toContain('active in the last 7 days (all accounts): 1');
  });

  it('counts those who made a page and those who pay', () => {
    const text = report([
      person(1, { extraPages: 3, pro: true }),
      person(1, { extraPages: 0 }),
    ]);
    const cells = row(text, REF, '(none)');

    // name, new, back after 1 / 7 / 28 days, active, made a page, pro
    expect(cells[6]).toBe('1');
    expect(cells[7]).toBe('1');
  });

  it('groups by tag and by pick, and names the empty ones', () => {
    const text = report([
      person(1, { ref: 'hn-show', heardFrom: 'hacker-news' }),
      person(1, { ref: 'hn-show' }),
      person(1),
    ]);

    expect(row(text, REF, 'hn-show')[1]).toBe('2');
    expect(row(text, REF, '(none)')[1]).toBe('1');
    expect(row(text, HEARD, 'hacker-news')[1]).toBe('1');
    expect(row(text, HEARD, '(not said)')[1]).toBe('2');
  });

  it('keeps accounts of the old app out of the tables by cohort, not out of the totals', () => {
    const text = report([person(60), person(1)]);

    expect(text).toContain('verified accounts, ever: 2 (since 2026-12-01: 1)');
    expect(row(text, REF, '(none)')[1]).toBe('1');
  });

  it('lists the last 14 days, empty ones too', () => {
    const text = report([person(1)]);

    expect(row(text, DAYS, '2027-01-13')[1]).toBe('0');
    expect(row(text, DAYS, '2027-01-12')[1]).toBe('1');
    expect(row(text, DAYS, '2026-12-31')[1]).toBe('0');
  });

  it('prints no address, however the tags look', () => {
    const text = report([person(1, { ref: 'hn-show' })]);

    expect(text).not.toContain('@');
  });
});
