// The app removes the global localStorage/sessionStorage once it has booted and
// keeps its own copy in `appStorages` (src/boot/app-state.universal.ts). Code that
// runs later and still reads window.localStorage finds `undefined`: it fails
// quietly in the production build, which is the only place it happens.
import { readdirSync, readFileSync, statSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const SRC = path.resolve(__dirname, '../src');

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

describe('storage access', () => {
  it('goes through appStorages, not the global that the app removes', () => {
    const offenders: string[] = [];

    for (const file of sourceFiles(SRC)) {
      const relative = path.relative(SRC, file).split(path.sep).join('/');

      // Where the copies in `appStorages` are made
      if (relative === 'boot/app-state.universal.ts') {
        continue;
      }

      const lines = readFileSync(file, 'utf8').split('\n');

      lines.forEach((line, index) => {
        // Comments may talk about it
        const code = line
          .replace(/\/\/.*$/, '')
          .replace(/appStorages\.(local|session)/g, '');

        if (
          /(?<![.\w])(window\.|globalThis\.)?(localStorage|sessionStorage)\b(?!\s*:)/.test(
            code,
          )
        ) {
          offenders.push(`${relative}:${index + 1}: ${line.trim()}`);
        }
      });
    }

    expect(offenders).toEqual([]);
  });
});
