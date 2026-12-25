import { appStore, authStore, pagesStore, uiStore } from 'src/core/stores';

import { defineBoot } from './define-boot';

export default defineBoot(async ({ app }) => {
  app.config.globalProperties.global = globalThis;

  app.config.globalProperties.appStore = appStore;
  app.config.globalProperties.authStore = authStore;
  app.config.globalProperties.uiStore = uiStore;
  app.config.globalProperties.pagesStore = pagesStore;
});
