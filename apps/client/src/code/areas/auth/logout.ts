import { mainLogger } from 'src/boot/logger.client';
import { appStorages } from 'src/code/app-storages';
import { authStore } from 'src/code/stores';

import { clearCookie } from '../../cookies';
import { trpcClient } from '../../trpc';
import { multiModePath } from '../../utils/misc';
import { clearClientTokenExpirations } from './tokens';

export async function logout() {
  mainLogger.sub('logout').info('Logging out');

  const logoutPromise = trpcClient.sessions.logout.mutate();

  authStore().loggedIn = false;

  // Clear storage

  appStorages.session.removeItem('demo');

  appStorages.current.removeItem('caseSensitiveEmail');
  appStorages.current.removeItem('userId');
  appStorages.current.removeItem('sessionId');
  appStorages.current.removeItem('personalGroupId');

  appStorages.current.removeItem('publicKeyring');
  appStorages.current.removeItem('encryptedPrivateKeyring');
  appStorages.current.removeItem('encryptedSymmetricKeyring');

  // Clear token expirations

  clearClientTokenExpirations();

  // Clear loggedIn

  clearCookie('loggedIn');

  appStorages.current.removeItem('loggedIn');

  try {
    await logoutPromise;
  } catch (error) {
    mainLogger.error(error);
  }

  location.href = multiModePath('/');
}
