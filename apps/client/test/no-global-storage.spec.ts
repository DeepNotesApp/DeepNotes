// The app reads the storages through `appStorages` (src/core/app-storages.ts):
// its `session` passes every write on to the other tabs, which the global
// `sessionStorage` does not.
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
  it('goes through appStorages, not the globals', () => {
    const offenders: string[] = [];

    for (const file of sourceFiles(SRC)) {
      const relative = path.relative(SRC, file).split(path.sep).join('/');

      // Where `appStorages` is filled in
      if (relative === 'boot/app-state.universal.ts') {
        continue;
      }

      // Comments may talk about it. Blank them, keeping the line numbers
      const lines = readFileSync(file, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, (comment) =>
          comment.replace(/[^\n]/g, ''),
        )
        .split('\n');

      lines.forEach((line, index) => {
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
