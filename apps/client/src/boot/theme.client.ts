import { appStorages } from 'src/core/app-storages';
import { startTheme } from 'src/shared/theme/use-theme';

import { defineBoot } from './define-boot';

export default defineBoot(() => {
  startTheme(appStorages.local);
});
