import { Resolvable } from '@stdlib/misc';

/**
 * Without "remember me" a session lives in `sessionStorage`, which each tab has
 * to itself. This shares it between the open tabs: a new tab asks the others
 * for their copy, and every write is passed on.
 *
 * The messages are `localStorage` keys, written and removed at once, which the
 * other tabs see as `storage` events. Tabs still open from an earlier release
 * speak the same ones, so their names and values must stay.
 */

/** Held, shared, by every tab that has a session, so tabs can be counted. */
export const SESSION_HOLDER_LOCK = 'deepnotes-session-holder';

/** A tab with a session answers a request in this time unless it is busy. */
const NO_HOLDER_PATIENCE = 3_000;
/** How long to wait for a tab that is known to have the session. */
const HOLDER_PATIENCE = 30_000;
/** How long to wait for the other tabs to take the latest writes. */
const CONFIRMATION_PATIENCE = 2_000;

const ACK_PREFIX = 'ackSessionStorage:';

export interface SessionSync {
  /** `sessionStorage`, with every write passed on to the other tabs. */
  storage: Storage;

  /**
   * Resolves once this tab has the session: at once if it already does,
   * otherwise when another tab sends it, or when none will.
   */
  receive(): Promise<void>;

  /** Resolves once the other tabs have every write made so far. */
  confirm(): Promise<void>;
}

export function createSessionSync(input: {
  session: Storage;
  local: Storage;
  onStorage: (listener: (event: StorageEvent) => void) => void;
  /** Absent in old browsers: waits are then by time alone. */
  locks?: LockManager;
}): SessionSync {
  const { session, local, locks } = input;

  const hasSession = () => session.getItem('userId') != null;

  const send = (key: string, value: string) => {
    local.setItem(key, value);
    local.removeItem(key);
  };

  let releaseHolderLock: (() => void) | undefined;

  const updateHolderLock = () => {
    if (!hasSession()) {
      releaseHolderLock?.();
      releaseHolderLock = undefined;
    } else if (releaseHolderLock == null && locks != null) {
      const released = new Promise<void>(
        (resolve) => (releaseHolderLock = resolve),
      );

      void locks.request(
        SESSION_HOLDER_LOCK,
        { mode: 'shared' },
        () => released,
      );
    }
  };

  const otherHolders = async () => {
    const { held = [] } = (await locks?.query()) ?? {};
    const holders = held.filter(({ name }) => name === SESSION_HOLDER_LOCK);

    return holders.length - (releaseHolderLock == null ? 0 : 1);
  };

  const received = new Set<() => void>();
  const acks = new Set<(id: string) => void>();

  input.onStorage(({ key, oldValue, newValue }) => {
    // A message is the writing of a key: its removal says nothing
    if (key == null || oldValue != null || newValue == null) {
      return;
    }

    if (key === 'requestSessionStorage') {
      if (hasSession()) {
        send('initSessionStorage', JSON.stringify(entriesOf(session)));
      }

      return;
    }

    if (key.startsWith(ACK_PREFIX)) {
      for (const ack of acks) {
        ack(newValue);
      }

      return;
    }

    if (key === 'confirmSessionStorage') {
      // Events from one tab arrive in order: its earlier writes are in
      if (releaseHolderLock != null) {
        send(`${ACK_PREFIX}${Math.random()}`, newValue);
      }

      return;
    }

    if (key === 'initSessionStorage') {
      if (hasSession()) {
        return;
      }

      for (const [name, value] of Object.entries(
        JSON.parse(newValue) as Record<string, string>,
      )) {
        session.setItem(name, value);
      }
    } else if (key === 'updateSessionStorage') {
      const change = JSON.parse(newValue) as { key: string; value: string };

      session.setItem(change.key, change.value);
    } else if (key === 'removeSessionStorage') {
      session.removeItem(newValue);
    } else if (key === 'clearSessionStorage') {
      session.clear();
    } else {
      return;
    }

    updateHolderLock();

    if (hasSession()) {
      for (const resolve of received) {
        resolve();
      }
    }
  });

  updateHolderLock();

  if (!hasSession()) {
    send('requestSessionStorage', '');
  }

  return {
    storage: {
      get length() {
        return session.length;
      },
      key: (index) => session.key(index),
      getItem: (key) => session.getItem(key),

      setItem(key, value) {
        session.setItem(key, value);
        send('updateSessionStorage', JSON.stringify({ key, value }));
        updateHolderLock();
      },
      removeItem(key) {
        session.removeItem(key);
        send('removeSessionStorage', key);
        updateHolderLock();
      },
      clear() {
        session.clear();
        send('clearSessionStorage', '');
        updateHolderLock();
      },
    },

    async receive() {
      if (hasSession()) {
        return;
      }

      const arrived = new Resolvable();
      const done = () => arrived.resolve(undefined);

      received.add(done);
      send('requestSessionStorage', '');

      const patience =
        (await otherHolders()) > 0 ? HOLDER_PATIENCE : NO_HOLDER_PATIENCE;

      await within(arrived, patience);
      received.delete(done);
    },

    async confirm() {
      if (locks == null) {
        // No way to count the tabs: give the events time to arrive
        await within(new Promise(() => {}), 500);
        return;
      }

      let missing = await otherHolders();

      if (missing <= 0) {
        return;
      }

      const id = `${Math.random()}`;
      const confirmed = new Resolvable();
      const ack = (ackId: string) => {
        if (ackId === id && --missing === 0) {
          confirmed.resolve(undefined);
        }
      };

      acks.add(ack);
      send('confirmSessionStorage', id);

      // A frozen tab answers nothing: do not hold the others up for it
      await within(confirmed, CONFIRMATION_PATIENCE);
      acks.delete(ack);
    },
  };
}

function entriesOf(storage: Storage) {
  const entries: Record<string, string> = {};

  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    const value = key == null ? null : storage.getItem(key);

    if (key != null && value != null) {
      entries[key] = value;
    }
  }

  return entries;
}

async function within(promise: PromiseLike<unknown>, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;

  await Promise.race([
    promise,
    new Promise((resolve) => (timer = setTimeout(resolve, ms))),
  ]);

  clearTimeout(timer);
}
