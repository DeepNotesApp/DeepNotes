import {
  isLoggedInHint,
  needsAppModules,
  readySodium,
} from 'src/core/app-modules';

import { defineBoot } from '#q-app/wrappers';

export default defineBoot(async () => {
  // The browser waits for it later, with the other app modules, when the
  // visitor needs them. The server always needs it.
  if (
    process.env.SERVER ||
    needsAppModules(location.pathname, isLoggedInHint())
  ) {
    await readySodium();
  }
});
