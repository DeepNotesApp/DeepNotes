import { describe, expect, it } from 'vitest';

import {
  isWithinTimeout,
  trackTimeouts,
} from '../src/shared/utils/timeout-tracking';

/** A timer that runs what it is given when `flush` is called. */
function fakeTimers() {
  const pending: (() => void)[] = [];
  const target = {
    setTimeout: ((callback: () => void) => {
      pending.push(callback);
      return 0;
    }) as unknown as typeof globalThis.setTimeout,
  };

  return {
    target,
    flush: () => pending.splice(0).forEach((callback) => callback()),
  };
}

describe('trackTimeouts', () => {
  it('is only true inside a timeout callback', () => {
    const { target, flush } = fakeTimers();
    trackTimeouts(target);

    const seen: boolean[] = [];

    seen.push(isWithinTimeout());
    target.setTimeout(() => seen.push(isWithinTimeout()), 0);
    seen.push(isWithinTimeout());
    flush();
    seen.push(isWithinTimeout());

    expect(seen).toEqual([false, false, true, false]);
  });

  it('passes the extra arguments on, as setTimeout does', () => {
    const { target, flush } = fakeTimers();
    trackTimeouts(target);

    const received: unknown[] = [];

    (target.setTimeout as any)(
      (a: number, b: string) => received.push(a, b),
      0,
      1,
      'x',
    );
    flush();

    expect(received).toEqual([1, 'x']);
  });

  it('is off again after a callback that throws', () => {
    const { target, flush } = fakeTimers();
    trackTimeouts(target);

    target.setTimeout(() => {
      throw new Error('boom');
    }, 0);

    expect(flush).toThrow('boom');
    expect(isWithinTimeout()).toBe(false);
  });

  it('wraps only once, however often it is called', () => {
    const { target, flush } = fakeTimers();
    trackTimeouts(target);
    const wrapped = target.setTimeout;
    trackTimeouts(target);

    expect(target.setTimeout).toBe(wrapped);

    let calls = 0;
    target.setTimeout(() => calls++, 0);
    flush();

    expect(calls).toBe(1);
  });
});
