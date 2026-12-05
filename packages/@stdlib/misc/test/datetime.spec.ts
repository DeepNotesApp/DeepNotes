import { describe, expect, it, vi } from 'vitest';

import {
  addDays,
  addHours,
  addMinutes,
  addMonths,
  addSeconds,
  addYears,
  relativeTimeStr,
} from '../src/datetime';

const utc = (iso: string) => new Date(iso);

describe('adding to a date', () => {
  it('does not change the date it was given', () => {
    const date = utc('2026-03-10T12:00:00Z');

    addDays(date, 5);
    addMonths(date, 1);
    addSeconds(date, 1);

    expect(date.toISOString()).toBe('2026-03-10T12:00:00.000Z');
  });

  it('adds seconds, minutes and hours exactly', () => {
    const date = utc('2026-03-10T12:00:00Z');

    expect(addSeconds(date, 90).toISOString()).toBe('2026-03-10T12:01:30.000Z');
    expect(addMinutes(date, 15).toISOString()).toBe('2026-03-10T12:15:00.000Z');
    expect(addHours(date, 36).toISOString()).toBe('2026-03-12T00:00:00.000Z');
    expect(addMinutes(date, -15).toISOString()).toBe(
      '2026-03-10T11:45:00.000Z',
    );
  });

  it('adds days across the end of a month and of a year', () => {
    expect(addDays(utc('2026-01-30T12:00:00Z'), 3).getUTCDate()).toBe(2);
    expect(addDays(utc('2026-12-30T12:00:00Z'), 7).toISOString()).toBe(
      '2027-01-06T12:00:00.000Z',
    );
  });

  describe('months', () => {
    // Local times, as the function works in them: the tests hold in any zone
    const local = (y: number, m: number, d: number, h = 12, min = 0, sec = 0) =>
      new Date(y, m - 1, d, h, min, sec);
    const parts = (date: Date) => [
      date.getFullYear(),
      date.getMonth() + 1,
      date.getDate(),
    ];

    it('keeps the day of the month when it exists', () => {
      expect(parts(addMonths(local(2026, 3, 10), 1))).toEqual([2026, 4, 10]);
      expect(parts(addMonths(local(2026, 11, 10), 3))).toEqual([2027, 2, 10]);
      expect(parts(addMonths(local(2026, 3, 10), 0))).toEqual([2026, 3, 10]);
    });

    // "Kept for a month" is what a deleted page's date promises: from the 31st
    // it must not spill into the month after next
    it.each([
      [[2026, 1, 31], 1, [2026, 2, 28]],
      [[2028, 1, 31], 1, [2028, 2, 29]],
      [[2026, 3, 31], 1, [2026, 4, 30]],
      [[2026, 5, 31], 1, [2026, 6, 30]],
      [[2026, 10, 31], 4, [2027, 2, 28]],
      [[2026, 3, 31], -1, [2026, 2, 28]],
      [[2026, 12, 31], 2, [2027, 2, 28]],
      [[2026, 1, 30], 13, [2027, 2, 28]],
      [[2026, 12, 15], 1, [2027, 1, 15]],
      [[2026, 1, 15], -1, [2025, 12, 15]],
    ] as const)('%j plus %i month(s) is %j', (from, months, expected) => {
      expect(parts(addMonths(local(...from), months))).toEqual(expected);
    });

    it('keeps the time of day', () => {
      const result = addMonths(local(2026, 1, 31, 23, 59, 58), 1);

      expect([
        result.getHours(),
        result.getMinutes(),
        result.getSeconds(),
      ]).toEqual([23, 59, 58]);
    });

    it('with a fixed clock, adds to now', () => {
      vi.useFakeTimers();

      try {
        vi.setSystemTime(local(2026, 1, 31, 10));

        expect(parts(addMonths(new Date(), 1))).toEqual([2026, 2, 28]);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  it('adds years, and a leap day lands on the last day of February', () => {
    const result = addYears(new Date(2028, 1, 29, 12), 1);

    expect([result.getFullYear(), result.getMonth(), result.getDate()]).toEqual(
      [2029, 1, 28],
    );
    expect(addYears(new Date(2026, 2, 10, 12), 2).getFullYear()).toBe(2028);
  });
});

describe('relativeTimeStr', () => {
  const SECOND = 1000;
  const MINUTE = 60 * SECOND;
  const HOUR = 60 * MINUTE;
  const DAY = 24 * HOUR;

  it('says nothing without a difference', () => {
    expect(relativeTimeStr(undefined)).toBe('');
    expect(relativeTimeStr(null as any)).toBe('');
  });

  it('says "now" within a second, either way', () => {
    expect(relativeTimeStr(0)).toBe('now');
    expect(relativeTimeStr(999)).toBe('now');
    expect(relativeTimeStr(-999)).toBe('now');
  });

  it.each([
    [-5 * SECOND, '5 seconds ago'],
    [5 * SECOND, 'in 5 seconds'],
    [-MINUTE, '1 minute ago'],
    [-59 * MINUTE, '59 minutes ago'],
    [-HOUR, '1 hour ago'],
    [3 * HOUR, 'in 3 hours'],
    [-DAY, '1 day ago'],
    [-29 * DAY, '29 days ago'],
    [-30 * DAY, '1 month ago'],
    [-90 * DAY, '3 months ago'],
    [-360 * DAY, '1 year ago'],
    [720 * DAY, 'in 2 years'],
  ])('%i ms is %s', (diff, expected) => {
    expect(relativeTimeStr(diff)).toBe(expected);
  });

  it('moves to the next unit at its boundary', () => {
    expect(relativeTimeStr(-(MINUTE - 1))).toBe('60 seconds ago');
    expect(relativeTimeStr(-MINUTE)).toBe('1 minute ago');
  });
});
