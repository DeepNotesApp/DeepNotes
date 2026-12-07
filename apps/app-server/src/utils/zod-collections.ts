import { z } from 'zod';

// zod 3 keeps an issue for every entry that fails, so one request with millions
// of bad entries can run a Worker out of memory (GHSA-mrhx-c7xc-m3w5, fixed
// only in zod 4). These stop at the first one. Use them for every collection a
// client sends, instead of `.array()` and `z.record()`.

/** Parses one entry; on failure reports its first issue and nothing more. */
function parseEntry<T extends z.ZodTypeAny>(
  schema: T,
  value: unknown,
  key: string | number,
  context: z.RefinementCtx,
): { data: z.output<T> } | undefined {
  const result = schema.safeParse(value);

  if (result.success) {
    return { data: result.data };
  }

  const [issue] = result.error.issues;

  context.addIssue({
    code: z.ZodIssueCode.custom,
    message: issue?.message ?? 'Invalid entry',
    path: [key, ...(issue?.path ?? [])],
  });

  return undefined;
}

export function arrayOf<T extends z.ZodTypeAny>(item: T) {
  return z
    .custom<z.input<T>[]>(Array.isArray, 'Expected an array')
    .transform((values, context) => {
      const parsed: z.output<T>[] = [];

      for (const [index, value] of values.entries()) {
        const entry = parseEntry(item, value, index, context);

        if (entry == null) {
          return z.NEVER;
        }

        parsed.push(entry.data);
      }

      return parsed;
    });
}

const isPlainRecord = (value: unknown) =>
  typeof value === 'object' &&
  value != null &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value));

export function recordOf<T extends z.ZodTypeAny>(item: T) {
  return z
    .custom<Record<string, z.input<T>>>(isPlainRecord, 'Expected an object')
    .transform((record, context) => {
      const parsed: [string, z.output<T>][] = [];

      for (const [key, value] of Object.entries(record)) {
        // As z.record does: assigning it would change the prototype
        if (key === '__proto__') {
          continue;
        }

        const entry = parseEntry(item, value, key, context);

        if (entry == null) {
          return z.NEVER;
        }

        parsed.push([key, entry.data]);
      }

      return Object.fromEntries(parsed);
    });
}
