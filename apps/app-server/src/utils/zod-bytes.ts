import { z } from 'zod';

/** Keys, names, titles, hashes: far below this */
export const MAX_VALUE_BYTES = 256 * 1024;

/** Page content, and what is made from it */
export const MAX_CONTENT_BYTES = 32 * 1024 * 1024;

const bytesUpTo = (max: number) =>
  z
    .instanceof(Uint8Array)
    .refine((value) => value.byteLength <= max, 'The value is too large.');

// Every byte input has a limit: use these, not `z.instanceof(Uint8Array)`
export const valueBytes = () => bytesUpTo(MAX_VALUE_BYTES);
export const contentBytes = () => bytesUpTo(MAX_CONTENT_BYTES);
