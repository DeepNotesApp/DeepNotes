import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { afterRender, nextRender } from '../src/shared/utils/after-render';

describe('afterRender', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('runs after the updates queued so far have rendered, not before', async () => {
    const callback = vi.fn();

    afterRender(callback);

    await Promise.resolve();
    expect(callback).not.toHaveBeenCalled();

    vi.runAllTimers();
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('can be awaited', async () => {
    let done = false;
    void nextRender().then(() => (done = true));

    await vi.runAllTimersAsync();
    expect(done).toBe(true);
  });
});
