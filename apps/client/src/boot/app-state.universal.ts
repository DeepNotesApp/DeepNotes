import { initAppRuntime } from 'src/core/app-runtime';
import { createSessionSync } from 'src/core/session-sync';
import { shouldRememberSession } from 'src/shared/utils/misc';

import { defineBoot } from '#q-app/wrappers';

const moduleLogger = mainLogger.sub('boot/app-state.universal.ts');

import { appRuntime } from 'src/core/app-runtime-state';
import { appStorages } from 'src/core/app-storages';
import { appStore, authStore, pagesStore, uiStore } from 'src/core/stores';
import { userSession } from 'src/core/user-session';
import { mainLogger } from 'src/shared/utils/logger';

/** What a developer can reach from the browser console, as `deepnotes`. */
const devConsole: Record<string, unknown> = {};

moduleLogger.info('Initializing app state');

if (process.env.CLIENT) {
  appStorages.local ??= globalThis.localStorage;
  appStorages.sync ??= createSessionSync({
    session: globalThis.sessionStorage,
    local: globalThis.localStorage,
    onStorage: (listener) => window.addEventListener('storage', listener),
    locks: navigator.locks,
  });
  appStorages.session ??= appStorages.sync.storage;

  if (shouldRememberSession(appStorages.local)) {
    appStorages.current = appStorages.local;
  } else {
    appStorages.current = appStorages.session;
  }

  if (process.env.DEV) {
    // For poking around in the browser console
    Object.assign(devConsole, { appRuntime, userSession, appStorages });
    Object.assign(globalThis, { deepnotes: devConsole });
  }
}

export default defineBoot(async ({ store }) => {
  // The server renders every page, so it keeps what it always had. In the
  // browser the router starts these before the first page that needs them
  // (see app-modules.ts).
  if (process.env.SERVER) {
    await initAppRuntime();
  }

  if (process.env.DEV) {
    Object.assign(devConsole, {
      appStore: appStore(store),
      authStore: authStore(store),
      uiStore: uiStore(store),
      pagesStore: pagesStore(store),
    });
  }
});
