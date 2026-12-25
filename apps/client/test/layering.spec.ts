// The app is built in layers, and a layer may import only from the layers
// below it (and from itself). A dependency that points up, or sideways to a
// feature of the same layer, makes a cycle in the making: the feature can no
// longer be changed or tested alone. This spec reads every import (static,
// dynamic, `import type`) of every file in `src`, so a new dependency that
// breaks the order fails here, with the file that made it.
import { readdirSync, readFileSync, statSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const SRC = path.resolve(__dirname, '../src');

/**
 * From the bottom up. Features of one layer know nothing of each other.
 *
 * - `shared`: UI and utilities that know nothing of the app (not its stores,
 *   not its runtime, not its server).
 * - `core`: what every feature stands on (realtime client, services, the
 *   computed data graph, the Pinia stores in `src/stores`).
 * - `text-editor`, `feedback`: leaf features.
 * - `canvas`: the page editor's model and views. It declares what it needs
 *   from the app around it (`page-env.ts`, `page-host.ts`), so it does not
 *   know the page system that owns it.
 * - `pages`: the page system (cache, navigation, recents, favourites) and the
 *   API calls and dialogs about a page. `auth`: sessions and registration.
 * - `groups`: group management; `account`: the user's own settings.
 * - `notifications`: shows what happened in the user's groups.
 * - `toolbar`: the top bar and the commands (shortcuts, dialogs).
 * - `page-view`, `properties`, `sidebar`, `marketing`: the screens that put
 *   the features below together.
 */
const LAYERS: string[][] = [
  ['shared'],
  ['core'],
  ['features/text-editor', 'features/feedback'],
  ['features/canvas'],
  ['features/pages', 'features/auth'],
  ['features/groups', 'features/account'],
  ['features/notifications'],
  ['features/toolbar'],
  [
    'features/page-view',
    'features/properties',
    'features/sidebar',
    'features/marketing',
  ],
];

/**
 * The app is wired together on top (startup, routes, the page shell): it may
 * import anything, and nothing below may import it.
 */
const WIRING = [
  'App.vue',
  'app.ts',
  'entry-client.ts',
  'entry-server.ts',
  'boot',
  'layouts',
  'ui-kit',
  'pages',
  'router',
];

/**
 * Where the layers meet the features: `appRuntime` names the types of the
 * objects the app creates at startup, and `initAppRuntime` creates them.
 */
const COMPOSITION_ROOTS = new Set([
  'core/app-runtime.ts',
  'core/app-runtime-state.ts',
]);

const RANK = new Map<string, number>(
  LAYERS.flatMap((areas, rank) => areas.map((area) => [area, rank] as const)),
);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);

    return statSync(file).isDirectory()
      ? sourceFiles(file)
      : /\.(ts|vue)$/.test(file) && !file.endsWith('.d.ts')
      ? [file]
      : [];
  });
}

/** The folder of the layer or the feature a file belongs to. */
function areaOf(file: string): string {
  const [first, second] = path.relative(SRC, file).split(path.sep);

  // The Pinia stores are core's state, in a folder of their own
  return first === 'features'
    ? `features/${second}`
    : first === 'stores'
    ? 'core'
    : first;
}

function importsOf(file: string): string[] {
  return [
    ...readFileSync(file, 'utf8').matchAll(
      /(?:from|import)\s*\(?\s*'([^']+)'/g,
    ),
  ].flatMap((match) => {
    const spec = match[1];

    // Pictures and the like are no layer
    if (spec.startsWith('src/assets/')) {
      return [];
    }

    if (spec.startsWith('src/')) {
      return [path.join(SRC, spec.slice('src/'.length))];
    }

    return spec.startsWith('.') ? [path.resolve(path.dirname(file), spec)] : [];
  });
}

describe('layers', () => {
  it('places every folder of src and every feature', () => {
    const areas = [
      ...readdirSync(SRC).filter(
        (name) => name !== 'features' && name !== 'stores',
      ),
      ...readdirSync(path.join(SRC, 'features')).map(
        (name) => `features/${name}`,
      ),
    ].filter(
      (name) =>
        !/\.(d\.ts|scss|css)$/.test(name) && !['assets', 'css'].includes(name),
    );

    const unplaced = areas.filter(
      (area) => !RANK.has(area) && !WIRING.includes(area),
    );

    expect(unplaced).toEqual([]);
  });

  it('only imports from its own layer or the ones below', () => {
    const offenders: string[] = [];

    for (const file of sourceFiles(SRC)) {
      const area = areaOf(file);
      const rank = RANK.get(area);
      const relative = path.relative(SRC, file).split(path.sep).join('/');

      if (rank == null || COMPOSITION_ROOTS.has(relative)) {
        continue;
      }

      for (const target of importsOf(file)) {
        const targetArea = areaOf(target);

        if (targetArea === area) {
          continue;
        }

        const targetRank = RANK.get(targetArea);

        if (targetRank == null || targetRank >= rank) {
          offenders.push(`${relative} -> ${targetArea}`);
        }
      }
    }

    expect([...new Set(offenders)].sort()).toEqual([]);
  });
});
