import sodium from 'libsodium-wrappers-sumo';

import { defineBoot } from '#q-app/wrappers';

export default defineBoot(async () => {
  await sodium.ready;
});
