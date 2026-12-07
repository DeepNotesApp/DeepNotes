import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { arrayOf, recordOf } from 'src/utils/zod-collections';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

const entry = z.object({ name: z.string() });

describe.each([
  ['arrayOf', arrayOf(entry), (values: unknown[]) => values],
  [
    'recordOf',
    recordOf(entry),
    (values: unknown[]) => Object.fromEntries(values.entries()),
  ],
])('%s', (_, schema, collect) => {
  it('parses every entry, dropping unknown fields', () => {
    const input = collect([{ name: 'a', extra: 1 }, { name: 'b' }]);

    expect(schema.parse(input)).toEqual(
      collect([{ name: 'a' }, { name: 'b' }]),
    );
  });

  it('stops at the first bad entry, with one issue', () => {
    const parse = vi.spyOn(entry, 'safeParse');

    const result = schema.safeParse(
      collect(Array.from({ length: 1000 }, () => ({ name: 1 }))),
    );

    expect(result.success).toBe(false);
    expect(!result.success && result.error.issues).toHaveLength(1);
    expect(parse).toHaveBeenCalledTimes(1);

    parse.mockRestore();
  });

  it.each([undefined, null, 'text', 5, new Uint8Array(3)])(
    'refuses %j',
    (value) => {
      expect(schema.safeParse(value).success).toBe(false);
    },
  );
});

it('is what every server schema uses for a collection', () => {
  const src = path.join(__dirname, '../src');

  const offenders = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .filter(
      (file) => file.endsWith('.ts') && !file.endsWith('zod-collections.ts'),
    )
    .filter((file) =>
      /\bz\s*\.\s*(array|record|set|map)\(|\.array\(\)/.test(
        readFileSync(path.join(src, file), 'utf8'),
      ),
    );

  expect(offenders).toEqual([]);
});
