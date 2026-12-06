import { appRuntime } from 'src/core/app-runtime-state';
import { PAGES_KEY } from 'src/features/pages/use-pages';

import { defineBoot } from '#q-app/wrappers';

export default defineBoot(({ app }) => {
  // App level, so that dialogs and editor node views (which Vue mounts
  // outside the component tree) can inject it too
  app.provide(PAGES_KEY, {
    get current() {
      return appRuntime.pages;
    },
  });
});
