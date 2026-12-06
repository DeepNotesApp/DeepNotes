import { $quasar } from 'src/core/helpers';
import { appStore, authStore, pagesStore, uiStore } from 'src/core/stores';

import { defineBoot } from '#q-app/wrappers';

export default defineBoot(async ({ app, store }) => {
  $quasar(app.config.globalProperties.$q);

  if (process.env.CLIENT) {
    appStore(store);
    authStore(store);
    uiStore(store);
    pagesStore(store);
  }
});
