// A refresh whose answer is lost must not cost the user their session
import { cipherContext } from '@deeplib/misc';
import { bytesToBase64, base64ToBytes } from '@stdlib/base64';
import {
  createKeyring,
  createPrivateKeyring,
  createSymmetricKeyring,
  wrapSymmetricKey,
} from '@stdlib/crypto';
import sodium from 'libsodium-wrappers-sumo';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const items = new Map<string, string>();
  const storage = {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };

  return {
    items,
    storage,
    refresh: vi.fn(),
    logout: vi.fn(),
    unlock: vi.fn(),
    auth: {
      loggedIn: true,
      userId: 'user-1',
      oldSessionKey: '',
      newSessionKey: '',
    },
  };
});

vi.mock('src/core/app-storages', () => ({
  appStorages: { current: mocks.storage, session: {}, local: mocks.storage },
}));
vi.mock('src/core/routing', () => ({ redirectIfNecessary: vi.fn() }));
vi.mock('src/core/stores', () => ({ authStore: () => mocks.auth }));
vi.mock('src/core/trpc', () => ({
  trpcClient: { sessions: { refresh: { mutate: mocks.refresh } } },
}));
vi.mock('src/core/user-session', () => ({
  userSession: { isUnlocked: false, unlock: mocks.unlock },
}));
vi.mock('src/shared/utils/logger', () => {
  const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };

  return { mainLogger: { ...logger, sub: () => logger } };
});
vi.mock('src/shared/utils/helpers', () => ({
  route: () => ({ value: {} }),
  router: () => ({}),
}));
vi.mock('../src/features/auth/logout', () => ({ logout: mocks.logout }));
vi.mock('../src/features/auth/tokens', () => ({
  areClientTokensExpiring: () => true,
  isClientTokenValid: () => true,
  storeClientTokenExpirations: vi.fn(),
}));

const context = (name: 'SessionUserSymmetricKeyring') => ({
  associatedData: cipherContext(name, { userId: 'user-1' }),
});

let keys: Uint8Array[];
let secret: Uint8Array;

beforeAll(async () => {
  await sodium.ready;
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.items.clear();
  vi.stubGlobal('navigator', {});

  keys = [0, 1].map(() => sodium.crypto_aead_xchacha20poly1305_ietf_keygen());

  const symmetric = createSymmetricKeyring();
  secret = symmetric.content;
  const privateKeys = createPrivateKeyring(
    sodium.crypto_box_keypair().privateKey,
  );

  mocks.items.set('personalGroupId', 'group-1');
  mocks.items.set(
    'publicKeyring',
    bytesToBase64(
      createKeyring(sodium.crypto_box_keypair().publicKey).wrappedValue,
    ),
  );
  mocks.items.set(
    'encryptedPrivateKeyring',
    bytesToBase64(
      privateKeys.wrapSymmetric(wrapSymmetricKey(keys[0]), {
        associatedData: cipherContext('SessionUserPrivateKeyring', {
          userId: 'user-1',
        }),
      }).wrappedValue,
    ),
  );
  mocks.items.set(
    'encryptedSymmetricKeyring',
    bytesToBase64(
      symmetric.wrapSymmetric(
        wrapSymmetricKey(keys[0]),
        context('SessionUserSymmetricKeyring'),
      ).wrappedValue,
    ),
  );
});

/** What is stored opens with the key, and is the keyring it was. */
const storedOpensWith = (key: Uint8Array) =>
  createSymmetricKeyring(
    base64ToBytes(mocks.items.get('encryptedSymmetricKeyring')!),
  ).unwrapSymmetric(
    wrapSymmetricKey(key),
    context('SessionUserSymmetricKeyring'),
  ).content;

const answer = () => ({ oldSessionKey: keys[0], newSessionKey: keys[1] });

describe('refreshing the tokens', () => {
  it('asks again under the same name until an answer is stored', async () => {
    const { tryRefreshTokens } = await import('../src/features/auth/refresh');

    mocks.refresh.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await tryRefreshTokens();

    mocks.refresh.mockResolvedValueOnce(answer());
    await tryRefreshTokens();

    const [[first], [second]] = mocks.refresh.mock.calls;

    expect(second.attempt).toBe(first.attempt);
    expect(mocks.items.has('refreshAttempt')).toBe(false);
    expect(mocks.logout).not.toHaveBeenCalled();
    expect(storedOpensWith(keys[1]!)).toEqual(secret);
  });

  it('takes an answer whose keys were already stored', async () => {
    const { tryRefreshTokens } = await import('../src/features/auth/refresh');

    mocks.refresh.mockResolvedValue(answer());
    await tryRefreshTokens();
    // Stopped before forgetting the attempt: the same answer comes again
    await tryRefreshTokens();

    expect(mocks.logout).not.toHaveBeenCalled();
    expect(storedOpensWith(keys[1]!)).toEqual(secret);
  });

  it('logs out on keys that open nothing', async () => {
    const { tryRefreshTokens } = await import('../src/features/auth/refresh');
    const other = () => sodium.crypto_aead_xchacha20poly1305_ietf_keygen();

    mocks.refresh.mockResolvedValue({
      oldSessionKey: other(),
      newSessionKey: other(),
    });
    await tryRefreshTokens();

    expect(mocks.logout).toHaveBeenCalledOnce();
  });
});
