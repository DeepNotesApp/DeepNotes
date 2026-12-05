import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AwarenessStore } from '../src/awareness';
import { PendingRequests } from '../src/pending-requests';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('PendingRequests', () => {
  it('believes an answer once', () => {
    const requests = new PendingRequests();

    requests.add('a');

    expect(requests.take('a')).toBe(true);
    expect(requests.take('a')).toBe(false);
  });

  it('does not believe an answer to a request it never made', () => {
    expect(new PendingRequests().take('forged')).toBe(false);
  });

  it('does not believe a late answer, and forgets it', () => {
    const requests = new PendingRequests();

    requests.add('a');
    requests.add('b');

    vi.advanceTimersByTime(29_999);

    expect(requests.take('a')).toBe(true);

    vi.advanceTimersByTime(2);

    expect(requests.take('b')).toBe(false);
  });

  it('keeps requests apart', () => {
    const requests = new PendingRequests();

    requests.add('a');
    requests.add('b');

    expect(requests.take('b')).toBe(true);
    expect(requests.take('a')).toBe(true);
  });

  it('drops the expired ones when a new one comes, so it cannot grow forever', () => {
    const requests = new PendingRequests();

    for (let i = 0; i < 1000; i++) {
      requests.add(`old-${i}`);
    }

    vi.advanceTimersByTime(31_000);

    requests.add('new');

    expect(requests.size).toBe(1);
  });
});

describe('AwarenessStore', () => {
  const bytes = (...values: number[]) => new Uint8Array(values);

  it('lists what it was given, oldest expiration first', () => {
    const store = new AwarenessStore();

    store.add([bytes(1)]);

    vi.advanceTimersByTime(1000);

    store.add([bytes(2)]);

    expect(store.list()).toEqual([bytes(1), bytes(2)]);
  });

  it('forgets after 30 seconds', () => {
    const store = new AwarenessStore();

    store.add([bytes(1)]);

    vi.advanceTimersByTime(29_999);

    expect(store.list()).toEqual([bytes(1)]);

    vi.advanceTimersByTime(2);

    expect(store.list()).toEqual([]);
  });

  it('keeps one entry for the same update, and renews it', () => {
    const store = new AwarenessStore();

    store.add([bytes(1, 2)]);

    vi.advanceTimersByTime(20_000);

    store.add([bytes(1, 2)]);

    vi.advanceTimersByTime(20_000);

    expect(store.list()).toEqual([bytes(1, 2)]);
  });

  it('does not grow with what expired', () => {
    const store = new AwarenessStore();

    for (let i = 0; i < 500; i++) {
      store.add([bytes(i % 256, i >> 8)]);
    }

    vi.advanceTimersByTime(31_000);

    store.add([bytes(255, 255)]);

    expect(store.size).toBe(1);
  });
});
