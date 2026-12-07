import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createSessionSync,
  SESSION_HOLDER_LOCK,
} from '../src/core/session-sync';

class MemoryStorage implements Storage {
  private readonly _items = new Map<string, string>();

  get length() {
    return this._items.size;
  }
  key(index: number) {
    return [...this._items.keys()][index] ?? null;
  }
  getItem(key: string) {
    return this._items.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this._items.set(key, value);
  }
  removeItem(key: string) {
    this._items.delete(key);
  }
  clear() {
    this._items.clear();
  }
}

/** A browser: one `localStorage` and one lock manager for all its tabs. */
function createBrowser({ withLocks = true } = {}) {
  const shared = new MemoryStorage();
  const listeners = new Set<(event: StorageEvent) => void>();
  const held: { name: string }[] = [];
  const messages: string[] = [];

  const locks = {
    async request(
      name: string,
      _options: unknown,
      callback: () => Promise<void>,
    ) {
      const lock = { name };
      held.push(lock);
      await callback();
      held.splice(held.indexOf(lock), 1);
    },
    query: async () => ({ held: [...held] }),
  } as unknown as LockManager;

  function openTab(
    options: { session?: Record<string, string>; delay?: number } = {},
  ) {
    const session = new MemoryStorage();

    for (const [key, value] of Object.entries(options.session ?? {})) {
      session.setItem(key, value);
    }

    let listener: ((event: StorageEvent) => void) | undefined;

    const tell = (key: string, oldValue: string | null) => {
      const newValue = shared.getItem(key);

      for (const other of listeners) {
        if (other !== listener) {
          // In order, and after the writer has moved on
          queueMicrotask(() =>
            other({ key, oldValue, newValue } as StorageEvent),
          );
        }
      }
    };

    const local = {
      setItem(key: string, value: string) {
        const old = shared.getItem(key);
        shared.setItem(key, value);
        messages.push(key);
        tell(key, old);
      },
      removeItem(key: string) {
        const old = shared.getItem(key);
        shared.removeItem(key);
        tell(key, old);
      },
    } as Storage;

    const sync = createSessionSync({
      session,
      local,
      onStorage(handler) {
        // `delay`: a tab too busy to look at its events for a while
        listener = options.delay
          ? (event) => setTimeout(() => handler(event), options.delay)
          : handler;
        listeners.add(listener);
      },
      locks: withLocks ? locks : undefined,
    });

    return { session, sync };
  }

  const holders = () =>
    held.filter(({ name }) => name === SESSION_HOLDER_LOCK).length;

  return { openTab, holders, shared, messages };
}

const signedIn = { userId: 'user', encryptedPrivateKeyring: 'old' };

/** How long `promise` took to resolve, on the fake clock. */
async function duration(promise: Promise<void>) {
  const start = Date.now();
  let end: number | undefined;

  void promise.then(() => (end = Date.now()));
  await vi.runAllTimersAsync();

  return end == null ? undefined : end - start;
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('session sync', () => {
  it('gives a new tab the session of an open one', async () => {
    const browser = createBrowser();

    browser.openTab({ session: signedIn });
    const tab = browser.openTab();

    expect(await duration(tab.sync.receive())).toBe(0);
    expect(tab.session.getItem('encryptedPrivateKeyring')).toBe('old');
  });

  it('waits for a busy tab that has the session', async () => {
    const browser = createBrowser();

    browser.openTab({ session: signedIn, delay: 10_000 });
    const tab = browser.openTab();

    expect(await duration(tab.sync.receive())).toBe(10_000);
    expect(tab.session.getItem('userId')).toBe('user');
  });

  it('gives up soon when no tab has it', async () => {
    const browser = createBrowser();

    browser.openTab();
    const tab = browser.openTab();

    expect(await duration(tab.sync.receive())).toBe(3_000);
    expect(tab.session.length).toBe(0);
  });

  it('passes writes on, and leaves no message behind', async () => {
    const browser = createBrowser();
    const first = browser.openTab({ session: signedIn });
    const second = browser.openTab();

    await duration(second.sync.receive());

    first.sync.storage.setItem('encryptedPrivateKeyring', 'new');
    await vi.runAllTimersAsync();
    expect(second.session.getItem('encryptedPrivateKeyring')).toBe('new');

    first.sync.storage.removeItem('encryptedPrivateKeyring');
    await vi.runAllTimersAsync();
    expect(second.session.getItem('encryptedPrivateKeyring')).toBeNull();

    second.sync.storage.clear();
    await vi.runAllTimersAsync();
    expect(first.session.length).toBe(0);
    expect(browser.shared.length).toBe(0);
  });

  it('counts only the tabs that have a session', async () => {
    const browser = createBrowser();
    const first = browser.openTab({ session: signedIn });

    browser.openTab();
    await vi.runAllTimersAsync();
    expect(browser.holders()).toBe(2);

    first.sync.storage.clear();
    await vi.runAllTimersAsync();
    expect(browser.holders()).toBe(0);
  });

  it('confirms once every other tab has the writes', async () => {
    const browser = createBrowser();
    const first = browser.openTab({ session: signedIn });
    const slow = browser.openTab({ session: signedIn, delay: 700 });
    const other = browser.openTab({ session: signedIn });

    first.sync.storage.setItem('encryptedPrivateKeyring', 'new');

    expect(await duration(first.sync.confirm())).toBeGreaterThanOrEqual(700);
    expect(slow.session.getItem('encryptedPrivateKeyring')).toBe('new');
    expect(other.session.getItem('encryptedPrivateKeyring')).toBe('new');
  });

  it('does not wait to confirm when it is the only tab', async () => {
    const browser = createBrowser();
    const tab = browser.openTab({ session: signedIn });

    expect(await duration(tab.sync.confirm())).toBe(0);
  });

  it('does not wait forever for a frozen tab', async () => {
    const browser = createBrowser();
    const tab = browser.openTab({ session: signedIn });

    browser.openTab({ session: signedIn, delay: 1_000_000 });

    expect(await duration(tab.sync.confirm())).toBe(2_000);
  });

  it('waits by time where there are no locks', async () => {
    const browser = createBrowser({ withLocks: false });
    const tab = browser.openTab({ session: signedIn });

    expect(await duration(tab.sync.confirm())).toBe(500);
  });

  it('keeps the message names that open tabs of earlier releases use', () => {
    const browser = createBrowser();
    const tab = browser.openTab();

    tab.sync.storage.setItem('key', 'value');
    tab.sync.storage.removeItem('key');
    tab.sync.storage.clear();

    expect(browser.messages).toEqual([
      'requestSessionStorage',
      'updateSessionStorage',
      'removeSessionStorage',
      'clearSessionStorage',
    ]);
  });
});
