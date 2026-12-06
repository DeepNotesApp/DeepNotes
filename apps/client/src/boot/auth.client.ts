import { sleep } from '@stdlib/misc';
import { mainLogger } from 'src/boot/logger.client';
import { isLoggedInHint } from 'src/code/app-modules';
import { appStorages } from 'src/code/app-storages';
import { authStore } from 'src/code/stores';

import { defineBoot } from '#q-app/wrappers';

const _moduleLogger = mainLogger.sub('boot/auth.client.ts');

export default defineBoot(async ({ store }) => {
  _moduleLogger.info('Booting');

  _moduleLogger.info('Initializing authStore().loggedIn');

  authStore(store).loggedIn = isLoggedInHint();

  if (authStore(store).loggedIn && appStorages.current.length === 0) {
    await sleep(500); // Required for cross-tab sessionStorage to work
  }

  authStore(store).userId = appStorages.current.getItem('userId') ?? '';
  authStore(store).sessionId = appStorages.current.getItem('sessionId') ?? '';

  // Try to refresh tokens

  // The refresh code pulls in the crypto library (1 MB): only visitors who
  // are logged in, or become so, need it
  await (async function refreshLoop() {
    if (authStore(store).loggedIn) {
      await (await import('src/code/areas/auth/refresh')).tryRefreshTokens();
    }

    setTimeout(refreshLoop, 60000);
  })();

  // The realtime client connects when the first app page opens (app-modules.ts)
});
