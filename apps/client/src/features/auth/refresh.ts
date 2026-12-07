import { cipherContext } from '@deeplib/misc';
import { base64ToBytes, bytesToBase64 } from '@stdlib/base64';
import type { SymmetricKey } from '@stdlib/crypto';
import {
  createKeyring,
  createPrivateKeyring,
  createSymmetricKeyring,
  wrapKeyPair,
  wrapSymmetricKey,
} from '@stdlib/crypto';
import { required } from '@stdlib/misc';
import { appStorages } from 'src/core/app-storages';
import { redirectIfNecessary } from 'src/core/routing';
import { authStore } from 'src/core/stores';
import { trpcClient } from 'src/core/trpc';
import { userSession } from 'src/core/user-session';
import { route, router } from 'src/shared/utils/helpers';
import { mainLogger } from 'src/shared/utils/logger';

import { logout } from './logout';
import { isSessionRejected } from './refresh-failure';
import {
  areClientTokensExpiring,
  isClientTokenValid,
  storeClientTokenExpirations,
} from './tokens';

const moduleLogger = mainLogger.sub('features/auth/refresh.ts');

let refreshing: Promise<void> | undefined;

/**
 * Refresh codes are single use, so two tabs refreshing at once make the
 * loser's request be refused, and a refused refresh logs the user out
 * everywhere. One tab at a time (the others then see fresh tokens and skip).
 */
export function tryRefreshTokens(): Promise<void> {
  // Several sockets ask at once when the app wakes up
  refreshing ??= refreshOneTabAtATime().finally(() => {
    refreshing = undefined;
  });

  return refreshing;
}

async function refreshOneTabAtATime(): Promise<void> {
  if (!('locks' in navigator)) {
    return await tryRefreshTokensUnlocked();
  }

  await navigator.locks.request('deepnotes-refresh-tokens', async () => {
    const expiration = () =>
      appStorages.current.getItem('accessTokenExpiration');
    const expirationBefore = expiration();

    await tryRefreshTokensUnlocked();

    // Without "remember me", the other tabs must have the new keys and
    // expirations before one of them takes the lock
    if (
      appStorages.current === appStorages.session &&
      expiration() !== expirationBefore
    ) {
      await appStorages.sync.confirm();
    }
  });
}

async function tryRefreshTokensUnlocked(): Promise<void> {
  moduleLogger.info('Trying to refresh tokens');

  if (!authStore().loggedIn) {
    moduleLogger.info(
      'authStore().loggedIn is false, skipping refresh request',
    );
    return;
  }

  // Logout if a requirement is not met

  if (
    !isClientTokenValid('refresh') ||
    appStorages.current.getItem('encryptedPrivateKeyring') == null ||
    appStorages.current.getItem('encryptedSymmetricKeyring') == null
  ) {
    moduleLogger.info('Requirements not met, logging out');
    await logout();
    return;
  }

  // Skip refresh if unnecessary

  if (userSession.isUnlocked && !areClientTokensExpiring()) {
    moduleLogger.info('Tokens are not expiring, skipping refresh request');
    return;
  }

  // Try to refresh tokens

  try {
    let oldSessionKey: SymmetricKey;
    let newSessionKey: SymmetricKey;

    if (authStore().oldSessionKey && authStore().newSessionKey) {
      moduleLogger.info(
        'Tokens already refreshed on server, skipping refresh request',
      );

      oldSessionKey = wrapSymmetricKey(
        base64ToBytes(authStore().oldSessionKey),
      );
      newSessionKey = wrapSymmetricKey(
        base64ToBytes(authStore().newSessionKey),
      );
    } else {
      moduleLogger.info('Sending refresh request');

      let response;

      try {
        response = await trpcClient.sessions.refresh.mutate(undefined);
      } catch (error) {
        if (isSessionRejected(error)) {
          throw error;
        }

        // No answer (offline, server restarting): the session is still good.
        // The next round tries again
        moduleLogger.warn('Refresh request got no answer, will retry');
        moduleLogger.warn(error);
        return;
      }

      oldSessionKey = wrapSymmetricKey(response.oldSessionKey);
      newSessionKey = wrapSymmetricKey(response.newSessionKey);
    }

    // Reencrypt keys

    moduleLogger.info('Reencrypting keys');

    const stored = (name: string) =>
      required(appStorages.current.getItem(name), `the stored ${name}`);

    const personalGroupId = stored('personalGroupId');

    const publicKeyring = createKeyring(base64ToBytes(stored('publicKeyring')));

    const privateKeyring = createPrivateKeyring(
      base64ToBytes(stored('encryptedPrivateKeyring')),
    ).unwrapSymmetric(oldSessionKey, {
      associatedData: cipherContext('SessionUserPrivateKeyring', {
        userId: authStore().userId,
      }),
    });

    const symmetricKeyring = createSymmetricKeyring(
      base64ToBytes(stored('encryptedSymmetricKeyring')),
    ).unwrapSymmetric(oldSessionKey, {
      associatedData: cipherContext('SessionUserSymmetricKeyring', {
        userId: authStore().userId,
      }),
    });

    userSession.unlock({
      keyPair: wrapKeyPair(publicKeyring, privateKeyring),
      symmetricKeyring,
      personalGroupId,
    });

    // Update storage

    appStorages.current.setItem(
      'encryptedPrivateKeyring',
      bytesToBase64(
        privateKeyring.wrapSymmetric(newSessionKey, {
          associatedData: cipherContext('SessionUserPrivateKeyring', {
            userId: authStore().userId,
          }),
        }).wrappedValue,
      ),
    );

    appStorages.current.setItem(
      'encryptedSymmetricKeyring',
      bytesToBase64(
        symmetricKeyring.wrapSymmetric(newSessionKey, {
          associatedData: cipherContext('SessionUserSymmetricKeyring', {
            userId: authStore().userId,
          }),
        }).wrappedValue,
      ),
    );

    // Finish refreshing tokens

    authStore().loggedIn = true;

    authStore().oldSessionKey = '';
    authStore().newSessionKey = '';

    storeClientTokenExpirations();

    moduleLogger.info('Tokens refreshed successfully');

    await redirectIfNecessary({
      router: router(),
      route: route().value,
      auth: authStore(),
    });
  } catch (error) {
    if (authStore().oldSessionKey && authStore().newSessionKey) {
      moduleLogger.info('Failed refreshing tokens server session keys.');
      moduleLogger.info('Retrying without server session keys.');

      authStore().oldSessionKey = '';
      authStore().newSessionKey = '';

      await tryRefreshTokensUnlocked();

      return;
    }

    moduleLogger.error('Failed to refresh tokens');
    moduleLogger.error(error);

    await logout();
  }
}
