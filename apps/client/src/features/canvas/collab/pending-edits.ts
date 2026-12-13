/**
 * Changes the server has not acknowledged yet, kept in the browser so that
 * closing it, or losing it, does not lose them. Each is encrypted with the
 * page's key, as the server would store it: nothing readable is written.
 */
export interface PendingEdit {
  id: string;
  /** The user who made it: nobody else's is sent */
  owner: string;
  pageId: string;
  data: Uint8Array;
  savedAt: number;
}

export interface PendingEdits {
  put(edit: PendingEdit): Promise<void>;
  remove(id: string): Promise<void>;
  /** Oldest first */
  ofPage(owner: string, pageId: string): Promise<PendingEdit[]>;
}

/** One that could not be sent for this long is given up. */
export const PENDING_EDITS_KEPT_MS = 30 * 24 * 60 * 60 * 1000;

const DATABASE = 'deepnotes-pending-edits';
const STORE = 'edits';

const done = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

export function createPendingEdits(factory: IDBFactory): PendingEdits {
  let database: Promise<IDBDatabase> | undefined;

  function open() {
    database ??= (async () => {
      const request = factory.open(DATABASE, 1);

      request.onupgradeneeded = () => {
        request.result
          .createObjectStore(STORE, { keyPath: 'id' })
          .createIndex('page', ['owner', 'pageId']);
      };

      const opened = await done(request);

      // A newer version of the app, in another tab, may want to change it
      opened.onversionchange = () => {
        opened.close();
        database = undefined;
      };

      return opened;
    })();

    // Tried again next time
    database.catch(() => (database = undefined));

    return database;
  }

  async function edits(mode: IDBTransactionMode) {
    return (await open()).transaction(STORE, mode).objectStore(STORE);
  }

  return {
    async put(edit) {
      await done((await edits('readwrite')).put(edit));
    },

    async remove(id) {
      await done((await edits('readwrite')).delete(id));
    },

    async ofPage(owner, pageId) {
      const found = (await done(
        (await edits('readonly')).index('page').getAll([owner, pageId]),
      )) as PendingEdit[];

      const oldest = Date.now() - PENDING_EDITS_KEPT_MS;
      const expired = found.filter((edit) => edit.savedAt < oldest);

      for (const edit of expired) {
        await done((await edits('readwrite')).delete(edit.id));
      }

      return found
        .filter((edit) => edit.savedAt >= oldest)
        .sort((a, b) => a.savedAt - b.savedAt || a.id.localeCompare(b.id));
    },
  };
}

let ofBrowser: PendingEdits | undefined;

/** The browser's own; undefined where it keeps nothing. */
export function browserPendingEdits() {
  if (typeof indexedDB === 'undefined') {
    return undefined;
  }

  ofBrowser ??= createPendingEdits(indexedDB);

  return ofBrowser;
}
