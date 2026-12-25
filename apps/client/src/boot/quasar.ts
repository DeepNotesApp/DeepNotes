// What is left of Quasar: its components, and the plugin that shows dialogs.
import { Dialog, Quasar } from 'quasar';
import iconSet from 'quasar/icon-set/svg-mdi-v7.js';
import type { App } from 'vue';

export function useQuasar(app: App, ssrContext?: Record<string, unknown>) {
  const options = {
    config: {
      dark: true,
      // No ripple: the interface is flat, hover and focus already say enough
      ripple: false,
    },
    // Its own icons (select arrows, checkboxes...) are inline SVG paths
    iconSet,
    plugins: { Dialog },
  };

  // The third argument exists only for a server render, and has no type
  app.use(Quasar, ...([options, ssrContext] as unknown as [typeof options]));
}
