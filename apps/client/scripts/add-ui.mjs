// Adds official shadcn-vue components to src/shared/ui (see
// docs/ground-truth/client-styling.md). The CLI imports `cn` from the npm
// package "cn" and installs it; this keeps the single `cn` of
// src/shared/ui/utils.ts instead, and formats the output like the rest of the
// code. It never writes over what is there: those files are ours by now.
// Usage: node scripts/add-ui.mjs <component>...
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const names = process.argv.slice(2);

if (names.length === 0) {
  console.error('Usage: node scripts/add-ui.mjs <component>...');
  process.exit(1);
}

const UI = 'src/shared/ui';
const taken = names.filter((name) => existsSync(join(UI, name)));

if (taken.length > 0) {
  console.error(`${taken.join(', ')}: already in ${UI}, change it there.`);
  process.exit(1);
}

const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' });

run('npx', ['shadcn-vue@2.9.0', 'add', ...names, '--yes']);

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else if (/\.(vue|ts)$/.test(path)) yield path;
  }
}

for (const path of files(UI)) {
  const text = readFileSync(path, 'utf8');
  const fixed = text.replace(/from (["'])cn\1/g, "from 'src/shared/ui/utils'");
  if (fixed !== text) writeFileSync(path, fixed);
}

run('pnpm', ['remove', 'cn']);
run('npx', ['eslint', '--fix', '--ext', '.ts,.vue', UI]);
