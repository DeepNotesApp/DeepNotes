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

export const appStorages = {} as AppStorages;
