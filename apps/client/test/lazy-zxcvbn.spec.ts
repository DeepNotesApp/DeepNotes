// The password dictionaries weigh 1.7 MB and must stay out of the app's first
// load: only utils/zxcvbn.ts may reach them, and only through import().
import { readdirSync, readFileSync, statSync } from 'fs';
import path from 'path';
import { expect, it } from 'vitest';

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

it('nothing imports the zxcvbn packages or zxcvbn-core statically', () => {
  const offenders = files(path.resolve(__dirname, '../src'))
    .filter((file) => !file.endsWith('zxcvbn-core.ts'))
    .filter((file) =>
      /^\s*import(?!\s+type)[^(]*from ['"](@zxcvbn-ts\/|.*zxcvbn-core)/m.test(
        readFileSync(file, 'utf8'),
      ),
    );

  expect(offenders).toEqual([]);
});
