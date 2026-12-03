// Sets one GitHub repository secret per variable the Workers use, from an env
// file (default .env.prod). Values go to `gh` on stdin, never on a command line.
//
//   node scripts/workers-secrets-upload.mjs <owner>/<repo> [env-file] [--dry-run]
//
// Needs `gh` logged in as someone allowed to manage the repository's secrets.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';

import { allSecretNames } from './workers-secret-names.mjs';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const [repo, file = '.env.prod'] = args.filter((arg) => !arg.startsWith('--'));

if (repo == null) {
  console.error('usage: workers-secrets-upload.mjs <owner>/<repo> [env-file] [--dry-run]');
  process.exit(1);
}

const values = {};

for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
  const match = /^([A-Z0-9_]+)=(.*)$/.exec(line);

  if (match != null) values[match[1]] = match[2].replace(/^"(.*)"$/, '$1');
}

const missing = allSecretNames.filter((name) => !values[name]);

if (missing.length > 0) {
  console.error(`Missing from ${file}: ${missing.join(', ')}`);
  process.exit(1);
}

for (const name of allSecretNames) {
  if (dryRun) {
    console.log(`would set ${name}`);
    continue;
  }

  const result = spawnSync('gh', ['secret', 'set', name, '-R', repo], {
    input: values[name],
    stdio: ['pipe', 'inherit', 'inherit'],
  });

  if (result.status !== 0) process.exit(result.status ?? 1);
}
