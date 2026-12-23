import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createDoubleClickChecker } from '../src/shared/utils/double-click';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function clicker() {
  const check = createDoubleClickChecker();

  return (x: number, y: number, afterMs = 0) => {
    vi.advanceTimersByTime(afterMs);

    return check({ clientX: x, clientY: y });
  };
}

describe('a double click', () => {
  it('is two clicks soon after each other at about the same place', () => {
    const click = clicker();

    expect(click(100, 100)).toBe(false);
    expect(click(105, 98, 200)).toBe(true);
  });

  it('is not two slow clicks, nor two far apart', () => {
    const click = clicker();

    expect(click(100, 100)).toBe(false);
    expect(click(100, 100, 300)).toBe(false);
    expect(click(200, 100, 100)).toBe(false);
  });

  it('counts right after a click elsewhere', () => {
    const click = clicker();

    click(500, 500);
    expect(click(100, 100, 50)).toBe(false);
    expect(click(100, 100, 100)).toBe(true);
  });

  it('is not made twice by three clicks', () => {
    const click = clicker();

    click(100, 100);
    expect(click(100, 100, 50)).toBe(true);
    expect(click(100, 100, 50)).toBe(false);
  });
});
