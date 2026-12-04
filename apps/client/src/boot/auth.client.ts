import { sleep } from '@stdlib/misc';
import { tryRefreshTokens } from 'src/code/areas/auth/refresh';

import { defineBoot } from '#q-app/wrappers';

const _moduleLogger = mainLogger.sub('boot/auth.client.ts');

export default defineBoot(async ({ store }) => {
  _moduleLogger.info('Booting');

  _moduleLogger.info('Initializing authStore().loggedIn');

  authStore(store).loggedIn =
    Cookies.get('loggedIn') === 'true' ||
    internals.storage.getItem('loggedIn') === 'true';

  if (authStore(store).loggedIn && internals.storage.length === 0) {
    await sleep(500); // Required for cross-tab sessionStorage to work
  }

  authStore(store).userId = internals.storage.getItem('userId') ?? '';
  authStore(store).sessionId = internals.storage.getItem('sessionId') ?? '';

  // Try to refresh tokens

  await (async function refreshLoop() {
    await tryRefreshTokens();

    setTimeout(refreshLoop, 60000);
  })();

  // The realtime client connects when the first app page opens (app-modules.ts)
});
