import { cipherContext } from '@deeplib/misc';
import { base64ToBytes } from '@stdlib/base64';
import { hmacSha256, wrapSymmetricKey } from '@stdlib/crypto';
import { bytesToText, required, textToBytes } from '@stdlib/misc';
import { once } from 'lodash';

const _userEmailEncryptionKey = once(() =>
  wrapSymmetricKey(
    base64ToBytes(
      required(
        process.env.USER_EMAIL_ENCRYPTION_KEY,
        'the USER_EMAIL_ENCRYPTION_KEY variable',
      ),
    ),
  ),
);

// Only needed while the key is being replaced: addresses that the current key
// can't read are read with this one. Nothing is ever encrypted with it.
const _userEmailFallbackKey = once(() =>
  process.env.USER_EMAIL_ENCRYPTION_KEY_FALLBACK
    ? wrapSymmetricKey(
        base64ToBytes(process.env.USER_EMAIL_ENCRYPTION_KEY_FALLBACK),
      )
    : null,
);

const _encryptionParams = {
  padding: true,
  associatedData: cipherContext('UserEmail'),
};

function _decryptUserEmailBytes(encryptedEmail: Uint8Array) {
  try {
    return _userEmailEncryptionKey().decrypt(encryptedEmail, _encryptionParams);
  } catch (error) {
    const fallbackKey = _userEmailFallbackKey();

    if (fallbackKey == null) {
      throw error;
    }

    return fallbackKey.decrypt(encryptedEmail, _encryptionParams);
  }
}

export function encryptUserEmail(email: string) {
  return _userEmailEncryptionKey().encrypt(
    textToBytes(
      (process.env.EMAIL_CASE_SENSITIVITY_EXCEPTIONS ?? '')
        .split(';')
        .includes(email)
        ? email
        : email.toLowerCase(),
    ),
    _encryptionParams,
  );
}
export function decryptUserEmail(encryptedEmail: Uint8Array) {
  return bytesToText(_decryptUserEmailBytes(encryptedEmail));
}

/**
 * Moves an encrypted address to the current key, without changing the address.
 *
 * @returns The new value, or `null` if the current key already reads it.
 * @throws If neither key can read it.
 */
export function reencryptUserEmail(encryptedEmail: Uint8Array) {
  try {
    _userEmailEncryptionKey().decrypt(encryptedEmail, _encryptionParams);

    return null;
  } catch (error) {
    return _userEmailEncryptionKey().encrypt(
      _decryptUserEmailBytes(encryptedEmail),
      _encryptionParams,
    );
  }
}

export function hashUserEmail(email: string) {
  return hmacSha256(
    (process.env.EMAIL_CASE_SENSITIVITY_EXCEPTIONS ?? '')
      .split(';')
      .includes(email)
      ? email
      : email.toLowerCase(),
    required(process.env.USER_EMAIL_SECRET, 'the USER_EMAIL_SECRET variable'),
  );
}
