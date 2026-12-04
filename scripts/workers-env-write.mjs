// CI: writes .env.prod from the repository secrets, only the names the Workers
// use. The workflow passes each one as an environment variable of the same name
// (scripts/check-workflow-secrets.mjs keeps the two lists equal). Nothing is
// printed but the names.
import fs from 'node:fs';

import { allOptionalSecretNames, allSecretNames } from './workers-secret-names.mjs';

const secrets = process.env;
const missing = allSecretNames.filter((name) => !secrets[name]);

if (missing.length > 0) {
  console.error(`Missing repository secrets: ${missing.join(', ')}`);
  process.exit(1);
}

const names = [
  ...allSecretNames,
  ...allOptionalSecretNames.filter((name) => secrets[name]),
];

fs.writeFileSync(
  process.argv[2] ?? '.env.prod',
  names.map((name) => `${name}=${secrets[name]}\n`).join(''),
  { mode: 0o600 },
);
console.log(`wrote ${names.length} variables`);
