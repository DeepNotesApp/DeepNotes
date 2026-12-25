import { appStorages } from 'src/core/app-storages';
import { authStore } from 'src/core/stores';
import { trpcClient } from 'src/core/trpc';
import { removeCookie } from 'src/shared/utils/cookies';
import { mainLogger } from 'src/shared/utils/logger';
import { multiModePath } from 'src/shared/utils/misc';

import { clearClientTokenExpirations } from './tokens';

export async function logout() {
  mainLogger.sub('logout').info('Logging out');

  const logoutPromise = trpcClient.sessions.logout.mutate();

  authStore().loggedIn = false;

  // Clear storage

  appStorages.current.removeItem('caseSensitiveEmail');
  appStorages.current.removeItem('userId');
  appStorages.current.removeItem('sessionId');
  appStorages.current.removeItem('personalGroupId');

  appStorages.current.removeItem('publicKeyring');
  appStorages.current.removeItem('encryptedPrivateKeyring');
  appStorages.current.removeItem('encryptedSymmetricKeyring');
  appStorages.current.removeItem('refreshAttempt');

  // Clear token expirations

  clearClientTokenExpirations();

  // Clear loggedIn

  removeCookie('loggedIn', { domain: process.env.HOST });

  appStorages.current.removeItem('loggedIn');

  try {
    await logoutPromise;
  } catch (error) {
    mainLogger.error(error);
  }

  location.href = multiModePath('/');
}
