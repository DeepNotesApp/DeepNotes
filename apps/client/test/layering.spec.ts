// The app is built in layers: `shared` and `core` are what the features stand
// on, so they must not know any feature. A dependency that points up makes a
// cycle, and the feature can no longer be changed or tested alone.
import { readdirSync, readFileSync, statSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const SRC = path.resolve(__dirname, '../src');

/** Where the layers meet the features: the app is put together here. */
const COMPOSITION_ROOTS = new Set([
  'core/app-runtime.ts', // creates the page system and the realtime client
  'core/app-runtime-state.ts', // names their types
]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);

    return statSync(file).isDirectory()
      ? sourceFiles(file)
      : /\.(ts|vue)$/.test(file)
      ? [file]
      : [];
  });
}

function importsOf(file: string): string[] {
  return [
    ...readFileSync(file, 'utf8').matchAll(
      /(?:from|import)\s*\(?\s*'([^']+)'/g,
    ),
  ].map((match) => match[1]);
}

describe('layers', () => {
  it.each(['shared', 'core'])('%s knows no feature', (layer) => {
    const offenders: string[] = [];

    for (const file of sourceFiles(path.join(SRC, layer))) {
      const relative = path.relative(SRC, file).split(path.sep).join('/');

      if (COMPOSITION_ROOTS.has(relative)) {
        continue;
      }

      for (const target of importsOf(file)) {
        if (target.startsWith('src/features/')) {
          offenders.push(`${relative} -> ${target}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });
});
