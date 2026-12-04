import { defineBoot } from '#q-app/wrappers';

// Every `mdi-<name>` icon in the code is drawn by a CSS mask from
// src/css/icons.css (generated, see scripts/gen-icons.mjs), so no icon font is
// downloaded. Pure function: Quasar caches its results.
function mapIcon(name: string) {
  if (name.startsWith('mdi-')) {
    return { cls: `app-icon app-icon-${name.slice(4)}` };
  }
}

export default defineBoot(({ app }) => {
  app.config.globalProperties.$q.iconMapFn = mapIcon;
});
