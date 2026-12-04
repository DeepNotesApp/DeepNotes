// The deploy job lists every secret the Workers use, one by one (dumping them
// all with toJSON(secrets) is what GitHub flags as malicious). This fails when
// that list and scripts/workers-secret-names.mjs differ, because a name missing
// from the workflow would be silently left out of the deploy.
import fs from 'node:fs';

import {
  allOptionalSecretNames,
  allSecretNames,
} from './workers-secret-names.mjs';

const workflow = fs.readFileSync('.github/workflows/ci.yml', 'utf8');
const listed = new Set(
  [...workflow.matchAll(/^\s+([A-Z0-9_]+): \$\{\{ secrets\.\1 \}\}$/gm)].map(
    (match) => match[1],
  ),
);
const wanted = [...allSecretNames, ...allOptionalSecretNames];
const missing = wanted.filter((name) => !listed.has(name));
const extra = [...listed].filter(
  (name) => !wanted.includes(name) && !name.startsWith('CLOUDFLARE_'),
);

if (workflow.includes('toJSON(secrets)')) {
  console.error('ci.yml must not dump every secret with toJSON(secrets)');
  process.exit(1);
}

if (missing.length > 0 || extra.length > 0) {
  if (missing.length > 0) console.error(`Not in ci.yml: ${missing.join(', ')}`);
  if (extra.length > 0) console.error(`Not in workers-secret-names.mjs: ${extra.join(', ')}`);
  process.exit(1);
}

console.log(`ci.yml lists the ${wanted.length} secrets`);
