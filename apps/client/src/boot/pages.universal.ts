import { appRuntime } from 'src/core/app-runtime-state';
import { PAGES_KEY } from 'src/features/pages/use-pages';
import { EDITOR_VIEWPORT_KEY } from 'src/features/text-editor/editor-viewport';

import { defineBoot } from '#q-app/wrappers';

export default defineBoot(({ app }) => {
  // App level, so that dialogs and editor node views (which Vue mounts
  // outside the component tree) can inject it too
  app.provide(PAGES_KEY, {
    get current() {
      return appRuntime.pages;
    },
  });

  // The editor knows only its viewport: here it is the page on screen
  app.provide(EDITOR_VIEWPORT_KEY, {
    get readOnly() {
      return appRuntime.pages.page?.readOnly ?? true;
    },
    get zoom() {
      return appRuntime.pages.page?.camera.zoom ?? 1;
    },
  });
});
