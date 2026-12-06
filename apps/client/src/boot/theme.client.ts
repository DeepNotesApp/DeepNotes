import { appStorages } from 'src/code/app-storages';
import { startTheme } from 'src/code/theme/use-theme';

import { defineBoot } from '#q-app/wrappers';

export default defineBoot(() => {
  startTheme(appStorages.local);
});
