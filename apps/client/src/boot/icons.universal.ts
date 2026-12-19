import { iconClasses } from 'src/shared/utils/icons';

import { defineBoot } from '#q-app/wrappers';

// Quasar's own components (q-btn `icon`, q-select arrows...) ask for their
// icons through this; `AppIcon` uses the same function. Pure function: Quasar
// caches its results.
export default defineBoot(({ app }) => {
  app.config.globalProperties.$q.iconMapFn = (name: string) => {
    const cls = iconClasses(name);

    if (cls != null) {
      return { cls };
    }
  };
});
