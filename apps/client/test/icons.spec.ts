// Every mdi-* icon the code uses must be in scripts/icons.map.json, and the
// generated src/css/icons.css must match it, or icons silently disappear.
import { readdirSync, readFileSync, statSync } from 'fs';
import path from 'path';
import { expect, it } from 'vitest';

// @ts-expect-error plain ESM script without types
import { buildCss } from '../scripts/gen-icons.mjs';

const map = JSON.parse(
  readFileSync(path.resolve(__dirname, '../scripts/icons.map.json'), 'utf8'),
) as Record<string, string>;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);

    return statSync(full).isDirectory()
      ? files(full)
      : /\.(ts|vue)$/.test(name)
      ? [full]
      : [];
  });
}

it('maps every icon the code uses', () => {
  const used = new Set<string>();

  for (const file of files(path.resolve(__dirname, '../src'))) {
    for (const match of readFileSync(file, 'utf8').matchAll(
      /(?<!svg-)mdi-([a-z0-9]+(?:-[a-z0-9]+)*)(?![a-z0-9]|-\$\{)/g,
    )) {
      used.add(match[1]);
    }
  }

  // Names built from a variable: mdi-chevron-${side}
  for (const side of ['left', 'right']) {
    used.add(`chevron-${side}`);
  }

  const missing = [...used].filter((name) => !(name in map));

  expect(missing).toEqual([]);
});

it('keeps icons.css in sync with the map', () => {
  expect(
    readFileSync(path.resolve(__dirname, '../src/css/icons.css'), 'utf8'),
  ).toBe(buildCss());
});
