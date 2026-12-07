import { pack } from 'msgpackr';

/**
 * The largest value a user may store through the realtime protocol. Everything
 * settable there is a title, a name, a flag or a small keyring, so legitimate
 * values are far below this. Without a limit, anyone allowed to edit a page
 * could store, cache and broadcast values as big as a whole message.
 */
export const MAX_SETTABLE_VALUE_BYTES = 256 * 1024;

export function isSettableValueSizeAllowed(value: unknown): boolean {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- values of any shape, stored and read by name
    return pack(value as any).byteLength <= MAX_SETTABLE_VALUE_BYTES;
  } catch (error) {
    // Cannot be stored anyway
    return false;
  }
}
