import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useSubmit } from '../src/features/auth/use-submit';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('submitting a form', () => {
  it('runs the action once, however often it is submitted', async () => {
    const action = vi.fn(async () => {});
    const { busy, submit } = useSubmit(action);

    const first = submit();
    const second = submit();

    expect(busy.value).toBe(true);

    await vi.runAllTimersAsync();
    await Promise.all([first, second]);

    expect(action).toHaveBeenCalledTimes(1);
    expect(busy.value).toBe(false);
  });

  it('keeps what failed, until the next try', async () => {
    const action = vi
      .fn<[], Promise<void>>()
      .mockRejectedValueOnce(new Error('Passwords do not match.'))
      .mockResolvedValue();
    const { busy, error, submit } = useSubmit(action);

    const failing = submit();
    await vi.runAllTimersAsync();
    await failing;

    expect(error.value).toBe('Passwords do not match.');
    expect(busy.value).toBe(false);

    const succeeding = submit();
    await vi.runAllTimersAsync();
    await succeeding;

    expect(error.value).toBe('');
  });

  it('says nothing when the user cancels a dialog', async () => {
    const { busy, error, submit } = useSubmit(() => Promise.reject());

    const run = submit();
    await vi.runAllTimersAsync();
    await run;

    expect(error.value).toBe('');
    expect(busy.value).toBe(false);
  });

  it('stays busy when the action is leaving the page', async () => {
    const { busy, submit, reset } = useSubmit(async () => {}, {
      leavesPage: true,
    });

    const run = submit();
    await vi.runAllTimersAsync();
    await run;

    expect(busy.value).toBe(true);

    reset();

    expect(busy.value).toBe(false);
  });
});
