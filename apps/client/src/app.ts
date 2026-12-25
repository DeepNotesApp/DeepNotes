import { createPinia } from 'pinia';
import type { App as VueApp, Component } from 'vue';

import App from './App.vue';
import { createAppRouter } from './router';

/** The app before it starts: the same in the browser and when rendering. */
export function createDeepNotes(createVueApp: (root: Component) => VueApp) {
  const app = createVueApp(App);
  const store = createPinia();

  app.use(store);

  return { app, store, router: createAppRouter(store) };
}
