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
    const requests = new PendingRequests<string>();

    requests.add('a', 'asked');

    expect(requests.take('a')).toBe('asked');
    expect(requests.take('a')).toBeUndefined();
  });

  it('does not believe an answer to a request it never made', () => {
    expect(new PendingRequests<string>().take('forged')).toBeUndefined();
  });

  it('does not believe a late answer, and forgets it', () => {
    const requests = new PendingRequests<string>();

    requests.add('a', 'asked');
    requests.add('b', 'asked');

    vi.advanceTimersByTime(5 * 60_000 - 1);

    expect(requests.take('a')).toBe('asked');

    vi.advanceTimersByTime(2);

    expect(requests.take('b')).toBeUndefined();
  });

  it('keeps requests apart', () => {
    const requests = new PendingRequests<string>();

    requests.add('a', 'asked');
    requests.add('b', 'asked');

    expect(requests.take('b')).toBe('asked');
    expect(requests.take('a')).toBe('asked');
  });

  it('drops the expired ones when a new one comes, so it cannot grow forever', () => {
    const requests = new PendingRequests<string>();

    for (let i = 0; i < 1000; i++) {
      requests.add(`old-${i}`, 'asked');
    }

    vi.advanceTimersByTime(5 * 60_000 + 1);

    requests.add('new', 'asked');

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
