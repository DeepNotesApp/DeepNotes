import { cipherContext } from '@deeplib/misc';
import { bytesToBase64 } from '@stdlib/base64';
import type { SymmetricKey } from '@stdlib/crypto';
import { createPrivateKeyring } from '@stdlib/crypto';
import { createSymmetricKeyring, wrapSymmetricKey } from '@stdlib/crypto';
import { appStorages } from 'src/core/app-storages';
import { $quasar, route } from 'src/shared/utils/helpers';
import { multiModePath } from 'src/shared/utils/misc';

import { storeClientTokenExpirations } from './tokens';

export async function login(input: {
  demo?: boolean;

  rememberSession: boolean;

  masterKey: SymmetricKey;

  userId: string;

  publicKeyring: Uint8Array;
  encryptedPrivateKeyring: Uint8Array;
  encryptedSymmetricKeyring: Uint8Array;

  sessionId: string;
  sessionKey: Uint8Array;

  personalGroupId: string;

  caseSensitiveEmail?: string;
}) {
  if (input.demo) {
    appStorages.local.setItem('demo', 'true');
  } else {
    appStorages.local.removeItem('demo');
  }

  if (input.rememberSession) {
    appStorages.current = appStorages.local;
  } else {
    appStorages.current = appStorages.session;
  }

  appStorages.current.setItem('loggedIn', 'true');

  if (input.caseSensitiveEmail != null) {
    appStorages.current.setItem('caseSensitiveEmail', input.caseSensitiveEmail);
  } else {
    appStorages.current.removeItem('caseSensitiveEmail');
  }

  appStorages.current.setItem('userId', input.userId);
  appStorages.current.setItem(
    'publicKeyring',
    bytesToBase64(input.publicKeyring),
  );
  appStorages.current.setItem('sessionId', input.sessionId);
  appStorages.current.setItem('personalGroupId', input.personalGroupId);

  const wrappedSessionKey = wrapSymmetricKey(input.sessionKey);

  appStorages.current.setItem(
    'encryptedPrivateKeyring',
    bytesToBase64(
      createPrivateKeyring(input.encryptedPrivateKeyring)
        .unwrapSymmetric(input.masterKey, {
          associatedData: cipherContext('UserPrivateKeyring', {
            userId: input.userId,
          }),
        })
        .wrapSymmetric(wrappedSessionKey, {
          associatedData: cipherContext('SessionUserPrivateKeyring', {
            userId: input.userId,
          }),
        }).wrappedValue,
    ),
  );
  appStorages.current.setItem(
    'encryptedSymmetricKeyring',
    bytesToBase64(
      createSymmetricKeyring(input.encryptedSymmetricKeyring)
        .unwrapSymmetric(input.masterKey, {
          associatedData: cipherContext('UserSymmetricKeyring', {
            userId: input.userId,
          }),
        })
        .wrapSymmetric(wrappedSessionKey, {
          associatedData: cipherContext('SessionUserSymmetricKeyring', {
            userId: input.userId,
          }),
        }).wrappedValue,
    ),
  );

  storeClientTokenExpirations();

  $quasar().notify({
    message: 'Logged in successfully.',
    type: 'positive',
  });

  if (route().value.query.redirect != null) {
    location.href = multiModePath(
      decodeURIComponent(route().value.query.redirect as string),
    );
  } else {
    location.href = multiModePath('/pages');
  }
}
