import { appStorages } from 'src/core/app-storages';
import { captureSignupRef } from 'src/features/auth/signup-source';

import { defineBoot } from './define-boot';

// Whichever page the visitor lands on: a link placed by hand may point at any of them
export default defineBoot(() => {
  captureSignupRef({
    search: window.location.search,
    storage: appStorages.local,
  });
});
