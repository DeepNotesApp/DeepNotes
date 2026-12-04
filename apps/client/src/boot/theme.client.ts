import { startTheme } from 'src/code/theme/use-theme';

import { defineBoot } from '#q-app/wrappers';

export default defineBoot(() => {
  startTheme(internals.localStorage);
});
