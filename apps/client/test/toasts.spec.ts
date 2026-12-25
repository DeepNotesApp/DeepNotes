import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createToasts,
  DEFAULT_TOAST_TIMEOUT,
} from '../src/shared/ui/toast/toasts';

describe('toasts', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const messages = (toasts: ReturnType<typeof createToasts>) =>
    toasts.items.map((toast) => toast.message);

  it('leave after a while, or stay when told to', () => {
    const toasts = createToasts();

    toasts.show({ message: 'short', timeout: 1000 });
    toasts.show({ message: 'usual' });
    toasts.show({ message: 'stays', timeout: 0 });

    vi.advanceTimersByTime(1000);
    expect(messages(toasts)).toEqual(['usual', 'stays']);

    vi.advanceTimersByTime(DEFAULT_TOAST_TIMEOUT);
    expect(messages(toasts)).toEqual(['stays']);
  });

  it('turn from the progress of a task into its result', () => {
    const toasts = createToasts();
    const update = toasts.show({ message: 'Moving...', timeout: 0 });

    update({ caption: '1 of 2' });
    vi.advanceTimersByTime(60_000);
    expect(toasts.items[0]).toMatchObject({
      message: 'Moving...',
      caption: '1 of 2',
    });

    // As `runBulkAction` ends: `undefined` is the usual time again
    update({ message: 'Moved.', caption: undefined, timeout: undefined });
    vi.advanceTimersByTime(DEFAULT_TOAST_TIMEOUT - 1);
    expect(messages(toasts)).toEqual(['Moved.']);
    vi.advanceTimersByTime(1);
    expect(messages(toasts)).toEqual([]);

    // Too late to say anything: it is gone
    update({ message: 'Again' });
    expect(messages(toasts)).toEqual([]);
  });

  it('count a repeated message, and start its time again', () => {
    const toasts = createToasts();

    toasts.show({ message: 'Copied.', type: 'positive' });
    vi.advanceTimersByTime(DEFAULT_TOAST_TIMEOUT - 1);
    toasts.show({ message: 'Copied.', type: 'positive' });
    vi.advanceTimersByTime(DEFAULT_TOAST_TIMEOUT - 1);

    expect(toasts.items).toHaveLength(1);
    expect(toasts.items[0].count).toBe(2);
  });

  it('keep apart what only looks the same', () => {
    const toasts = createToasts();

    toasts.show({ message: 'a' });
    toasts.show({ message: 'a', type: 'negative' });
    toasts.show({ message: 'a', group: false });
    // Each invitation has buttons for its own group
    toasts.show({ message: 'a', actions: [{ label: 'Accept' }] });
    toasts.show({ message: 'a', actions: [{ label: 'Accept' }] });

    expect(toasts.items).toHaveLength(5);
  });

  it('wait while they are pointed at', () => {
    const toasts = createToasts();

    toasts.show({ message: 'a' });
    const [{ id }] = toasts.items;

    toasts.hold(id);
    vi.advanceTimersByTime(60_000);
    expect(toasts.items).toHaveLength(1);

    toasts.release(id);
    vi.advanceTimersByTime(DEFAULT_TOAST_TIMEOUT);
    expect(toasts.items).toHaveLength(0);
  });
});
