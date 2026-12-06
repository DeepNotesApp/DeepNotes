import type { Replace } from '@stdlib/misc';

import { base64ToBytes } from './base64-to-bytes';

// The overload says what the types promise (a string becomes bytes, null stays
// null); the body is the one place that does it.
export function base64ToBytesSafe<T extends string | null | undefined>(
  input: T,
): Replace<T, string, Uint8Array>;
export function base64ToBytesSafe(
  input: string | null | undefined,
): Uint8Array | null | undefined {
  return input == null ? input : base64ToBytes(input);
}
