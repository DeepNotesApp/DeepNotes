/**
 * The app's own references to the browser storages. The browser's globals are
 * removed once the app has started, so code reads these (test/no-global-storage).
 */
export interface AppStorages {
  local: Storage;
  session: Storage;

  /** Where this session keeps its data: `local` if the user stays signed in. */
  current: Storage;
}

export const appStorages = {} as AppStorages;
