import { appStore, authStore, pagesStore, uiStore } from 'src/core/stores';

import { defineBoot } from '#q-app/wrappers';

export default defineBoot(async ({ app }) => {
  app.config.unwrapInjectedRef = true;

  app.config.globalProperties.global = globalThis;

  app.config.globalProperties.appStore = appStore;
  app.config.globalProperties.authStore = authStore;
  app.config.globalProperties.uiStore = uiStore;
  app.config.globalProperties.pagesStore = pagesStore;
});
