import { trackTimeouts } from 'src/code/utils/timeout-tracking';

import { defineBoot } from '#q-app/wrappers';

export default defineBoot(() => {
  trackTimeouts();
});
