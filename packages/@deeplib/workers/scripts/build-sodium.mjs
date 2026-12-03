// Workers forbid compiling WebAssembly from bytes at runtime, which is how
// libsodium-sumo loads itself. This copies its single embedded WASM module into
// a real .wasm file (Workers precompile those at deploy time) and patches the
// one `WebAssembly.instantiate` call to use it. The library code, and so every
// byte it produces, is untouched.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'generated');
const require = createRequire(import.meta.url);

const source = readFileSync(
  join(
    dirname(require.resolve('libsodium-sumo/package.json')),
    'dist/modules-sumo/libsodium-sumo.js',
  ),
  'utf8',
);

// The only embedded WASM binary (the others are data tables)
const blobs = [...source.matchAll(/[A-Za-z0-9+/=]{20000,}/g)].filter((match) =>
  Buffer.from(match[0], 'base64')
    .subarray(0, 4)
    .equals(Buffer.from([0, 0x61, 0x73, 0x6d])),
);
if (blobs.length !== 1) {
  throw new Error(`Expected one embedded WASM module, found ${blobs.length}.`);
}

const calls = source.split('WebAssembly.instantiate(').length - 1;
if (calls !== 1) {
  throw new Error(`Expected one WebAssembly.instantiate call, found ${calls}.`);
}

mkdirSync(out, { recursive: true });
writeFileSync(
  join(out, 'libsodium-sumo.wasm'),
  Buffer.from(blobs[0][0], 'base64'),
);

// The library thinks it runs on Node (nodejs_compat), so it wants __dirname
const patched = source.replace(
  'WebAssembly.instantiate(',
  'globalThis.__sodiumInstantiate(',
);
writeFileSync(
  join(out, 'libsodium-sumo.cjs'),
  `var __dirname = '/';\nvar __filename = '/libsodium-sumo.js';\n${patched}`,
);

console.log('Generated libsodium for Workers.');
