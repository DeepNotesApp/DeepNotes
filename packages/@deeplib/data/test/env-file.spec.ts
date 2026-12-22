import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import { loadLocalEnvFile } from '../src/env-file';

const directory = mkdtempSync(join(tmpdir(), 'env-file-'));
const file = join(directory, '.env');

writeFileSync(
  file,
  'POSTGRES_HOST=localhost\nPOSTGRES_PASSWORD="a#b"\nPOSTGRES_SSL=false # local\n',
);

describe('loading the local .env', () => {
  const saved = { ...process.env };

  beforeEach(() => {
    for (const name of Object.keys(process.env)) {
      if (name.startsWith('POSTGRES_')) delete process.env[name];
    }
  });

  afterEach(() => {
    process.env = { ...saved };
  });

  afterAll(() => rmSync(directory, { recursive: true }));

  it('reads it when no database is named, keeping what is set', () => {
    process.env.POSTGRES_PASSWORD = 'mine';

    expect(loadLocalEnvFile(file)).toBe(true);
    expect(process.env.POSTGRES_HOST).toBe('localhost');
    expect(process.env.POSTGRES_SSL).toBe('false');
    expect(process.env.POSTGRES_PASSWORD).toBe('mine');
  });

  it.each(['POSTGRES_URL', 'POSTGRES_HOST'])(
    'leaves it alone when %s is set',
    (name) => {
      process.env[name] = 'remote';

      expect(loadLocalEnvFile(file)).toBe(false);
      expect(process.env.POSTGRES_SSL).toBeUndefined();
    },
  );

  it('does without one', () => {
    expect(loadLocalEnvFile(join(directory, 'missing'))).toBe(false);
  });
});
