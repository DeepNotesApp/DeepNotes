import 'vue';

declare module 'vue' {
  interface ComponentCustomProperties {
    global: typeof globalThis;

    api: typeof api;

    appStore: typeof appStore;
    authStore: typeof authStore;
    uiStore: typeof uiStore;
    pagesStore: typeof pagesStore;
  }
}
