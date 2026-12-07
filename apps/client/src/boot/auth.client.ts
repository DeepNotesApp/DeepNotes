import { sleep } from '@stdlib/misc';
import { isLoggedInHint } from 'src/boot/app-modules';
import { appStorages } from 'src/core/app-storages';
import { authStore } from 'src/core/stores';
import { mainLogger } from 'src/shared/utils/logger';

import { defineBoot } from '#q-app/wrappers';

const _moduleLogger = mainLogger.sub('boot/auth.client.ts');

export default defineBoot(async ({ store }) => {
  _moduleLogger.info('Booting');

  _moduleLogger.info('Initializing authStore().loggedIn');

  authStore(store).loggedIn = isLoggedInHint();

  if (authStore(store).loggedIn && appStorages.current.length === 0) {
    // Required for cross-tab sessionStorage to work: another tab sends its
    // copy. A busy tab can be slow, and finding no keys logs the user out of
    // every tab, so wait for the copy instead of a fixed time
    for (let i = 0; i < 60 && appStorages.current.length === 0; i++) {
      await sleep(50);
    }
  }

  authStore(store).userId = appStorages.current.getItem('userId') ?? '';
  authStore(store).sessionId = appStorages.current.getItem('sessionId') ?? '';

  // Try to refresh tokens

  // The refresh code pulls in the crypto library (1 MB): only visitors who
  // are logged in, or become so, need it
  await (async function refreshLoop() {
    if (authStore(store).loggedIn) {
      await (await import('src/features/auth/refresh')).tryRefreshTokens();
    }

    setTimeout(refreshLoop, 60000);
  })();

  // The realtime client connects when the first app page opens (app-modules.ts)
});
