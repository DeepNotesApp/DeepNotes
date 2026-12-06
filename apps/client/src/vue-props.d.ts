import 'vue';

import type { appStore, authStore, pagesStore, uiStore } from 'src/code/stores';

declare module 'vue' {
  interface ComponentCustomProperties {
    global: typeof globalThis;

    appStore: typeof appStore;
    authStore: typeof authStore;
    uiStore: typeof uiStore;
    pagesStore: typeof pagesStore;
  }
}
