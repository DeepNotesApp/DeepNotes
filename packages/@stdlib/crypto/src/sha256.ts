import sodium from 'libsodium-wrappers-sumo';

// Both take text, read as UTF-8, and need libsodium to be ready (`sodium.ready`)

/** SHA-256 of the UTF-8 bytes of `message` */
export function sha256(message: string): Uint8Array {
  return sodium.crypto_hash_sha256(sodium.from_string(message));
}

// The streaming HMAC functions exist in libsodium-wrappers-sumo, but its
// published types (0.7.7) leave them out
const streaming = sodium as unknown as {
  crypto_auth_hmacsha256_init(key: Uint8Array): unknown;
  crypto_auth_hmacsha256_update(state: unknown, message: Uint8Array): void;
  crypto_auth_hmacsha256_final(state: unknown): Uint8Array;
};

/**
 * HMAC-SHA-256 of `message` under `key`, both as UTF-8. The key may have any
 * length (libsodium's one-shot `crypto_auth_hmacsha256` insists on 32 bytes,
 * so the streaming form is used).
 */
export function hmacSha256(message: string, key: string): Uint8Array {
  const state = streaming.crypto_auth_hmacsha256_init(sodium.from_string(key));

  streaming.crypto_auth_hmacsha256_update(state, sodium.from_string(message));

  return streaming.crypto_auth_hmacsha256_final(state);
}
