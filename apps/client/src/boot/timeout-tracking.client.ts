import { trackTimeouts } from 'src/shared/utils/timeout-tracking';

import { defineBoot } from '#q-app/wrappers';

export default defineBoot(() => {
  trackTimeouts();
});
