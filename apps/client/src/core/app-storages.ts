import type { SessionSync } from './session-sync';

/**
 * The browser storages as the app uses them. Code reads these and not the
 * globals (test/no-global-storage): writes to the global `sessionStorage` would
 * not reach the other tabs.
 */
export interface AppStorages {
  local: Storage;
  session: Storage;
  /** Shares `session` between the open tabs. */
  sync: SessionSync;

  /** Where this session keeps its data: `local` if the user stays signed in. */
  current: Storage;
}

let storages: AppStorages | undefined;

function inUse(): AppStorages {
  if (storages == null) {
    throw new Error('There is no browser storage here, or not yet.');
  }

  return storages;
}

/** Keeps the first ones: the tabs are already listening to them. */
export function provideAppStorages(create: () => AppStorages) {
  storages ??= create();
}

/** Only the browser has them: the server renders without. */
export const appStorages = {
  get isAvailable() {
    return storages != null;
  },

  get local() {
    return inUse().local;
  },
  get session() {
    return inUse().session;
  },
  get sync() {
    return inUse().sync;
  },
  get current() {
    return inUse().current;
  },
  set current(storage: Storage) {
    inUse().current = storage;
  },
};
