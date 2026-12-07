// Import this first in a Worker, and call `startSodium()` at the start of every
// request or scheduled run.
//
// libsodium (aliased to the generated copy, see scripts/build-sodium.mjs) calls
// `__sodiumInstantiate` instead of compiling WebAssembly from bytes, which
// Workers forbid. It also draws random numbers while starting up, which Workers
// only allow inside a request, so starting waits for the first call here.
// @ts-expect-error a Wrangler module rule turns this into a compiled WebAssembly.Module
import wasmModule from '../generated/libsodium-sumo.wasm';

// The executor runs at once, replacing this before it can be called
let start: () => void = () => undefined;
const started = new Promise<void>((resolve) => (start = resolve));

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- reaches into what the library does not type
(globalThis as any).__sodiumInstantiate = async (
  _bytes: unknown,
  imports: WebAssembly.Imports,
) => {
  await started;

  return {
    instance: await WebAssembly.instantiate(wasmModule, imports),
    module: wasmModule,
  };
};

export function startSodium() {
  start();
}
