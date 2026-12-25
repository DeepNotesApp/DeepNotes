import { appStore, authStore, pagesStore, uiStore } from 'src/core/stores';

import { defineBoot } from './define-boot';

export default defineBoot(({ store }) => {
  if (process.env.CLIENT) {
    appStore(store);
    authStore(store);
    uiStore(store);
    pagesStore(store);
  }
});
