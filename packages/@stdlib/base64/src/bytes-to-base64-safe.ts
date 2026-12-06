import type { Replace } from '@stdlib/misc';

import { bytesToBase64 } from './bytes-to-base64';

// The overload says what the types promise (bytes become a string, null stays
// null); the body is the one place that does it.
export function bytesToBase64Safe<T extends Uint8Array | null | undefined>(
  input: T,
): Replace<T, Uint8Array, string>;
export function bytesToBase64Safe(
  input: Uint8Array | null | undefined,
): string | null | undefined {
  return input == null ? input : bytesToBase64(input);
}
