import type { KeyPair, SymmetricKeyring } from '@stdlib/crypto';
import { initAppRuntime } from 'src/code/app-runtime';
import type { RealtimeClient } from 'src/code/areas/realtime/client';
import type { Pages } from 'src/code/pages/pages';
import { shouldRememberSession, wrapStorage } from 'src/code/utils/misc';
import type { Ref } from 'vue';
import type { RouteLocationNormalized, Router } from 'vue-router';

import { defineBoot } from '#q-app/wrappers';

import type { tiptap } from './tiptap.client';

const moduleLogger = mainLogger.sub('boot/internals.universal.ts');

export interface DeepNotesInternals {
  dict: Record<string, any>;

  localStorage: Storage;
  sessionStorage: Storage;
  storage: Storage;

  keyPair: KeyPair;

  symmetricKeyring: SymmetricKeyring;

  personalGroupId: string;

  router: Router;
  route: Ref<RouteLocationNormalized>;

  realtime: InstanceType<ReturnType<typeof RealtimeClient>>;

  tiptap: typeof tiptap;

  mobileAltKey: boolean;

  pages: Pages;
}

moduleLogger.info('Initializing internals');

internals.dict = {};

if (process.env.CLIENT) {
  internals.localStorage ??= wrapStorage(globalThis.localStorage);
  internals.sessionStorage ??= wrapStorage(globalThis.sessionStorage);

  if (shouldRememberSession()) {
    internals.storage = internals.localStorage;
  } else {
    internals.storage = internals.sessionStorage;
  }

  if (!process.env.DEV) {
    Object.defineProperty(globalThis, 'localStorage', { value: undefined });
    Object.defineProperty(globalThis, 'sessionStorage', { value: undefined });
  }

  if (process.env.DEV) {
    (globalThis as any).internals = internals;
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
    (internals as any).appStore = appStore(store);
    (internals as any).authStore = authStore(store);
    (internals as any).uiStore = uiStore(store);
    (internals as any).pagesStore = pagesStore(store);
  }
});
