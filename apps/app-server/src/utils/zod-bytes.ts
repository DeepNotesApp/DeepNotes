import { z } from 'zod';

/** Keys, names, titles, hashes: far below this */
export const MAX_VALUE_BYTES = 256 * 1024;

/** Page content, and what is made from it */
export const MAX_CONTENT_BYTES = 32 * 1024 * 1024;

// Typed as any byte array: `instanceof` alone admits only those backed by an
// `ArrayBuffer`, which what arrives need not be told apart from
const bytes = z.instanceof(Uint8Array) as z.ZodType<Uint8Array, Uint8Array>;

const bytesUpTo = (max: number) =>
  bytes.refine((value) => value.byteLength <= max, 'The value is too large.');

// Every byte input has a limit: use these, not `z.instanceof(Uint8Array)`
export const valueBytes = () => bytesUpTo(MAX_VALUE_BYTES);
export const contentBytes = () => bytesUpTo(MAX_CONTENT_BYTES);
