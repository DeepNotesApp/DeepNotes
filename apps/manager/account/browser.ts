/**
 * The registration a browser makes, outside a browser: the client's own functions,
 * with the Argon2 script its page loads.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createContext, runInContext } from 'node:vm';

import sodium from 'libsodium-wrappers-sumo';

import { deriveUserValues } from '../../client/src/core/crypto';
import { getRegistrationValues } from '../../client/src/features/auth/register';

// The same from this folder and from the bundle's (main.ts), one level under the app
const ARGON2_SCRIPT = path.resolve(
  __dirname,
  '../../client/public/argon2-bundled.min.js',
);

interface Argon2 {
  ArgonType: unknown;
  hash(options: object): Promise<{ hash: Uint8Array }>;
}

/**
 * Gives the client's code the `argon2` global that the page's <script> tag
 * does. The script takes another path where it sees Node (and fails there), so
 * it runs in a context that looks like a page: no `process`, its own `window`.
 */
function loadArgon2() {
  const host = globalThis as { argon2?: Argon2 };

  if (host.argon2 != null) {
    return;
  }

  const page = {
    WebAssembly,
    TextEncoder,
    TextDecoder,
    atob,
    setTimeout,
    clearTimeout,
    console,
  } as Record<string, unknown>;
  page.window = page;
  page.self = page;

  runInContext(readFileSync(ARGON2_SCRIPT, 'utf8'), createContext(page), {
    filename: ARGON2_SCRIPT,
  });

  const argon2 = page.argon2 as Argon2;

  host.argon2 = {
    ArgonType: argon2.ArgonType,
    // The page's arrays are of another realm: copied into one of this program's
    hash: async (options) => ({
      hash: new Uint8Array((await argon2.hash(options)).hash),
    }),
  };
}

/** The keys a password gives, as the sign-in form derives them */
export async function browserUserValues(email: string, password: string) {
  loadArgon2();
  await sodium.ready;

  return await deriveUserValues({ email, password });
}

/** What the registration form sends the server, besides the address */
export async function browserRegistration(email: string, password: string) {
  const derivedUserValues = await browserUserValues(email, password);

  return {
    loginHash: derivedUserValues.loginHash,
    values: await getRegistrationValues({ derivedUserValues }),
  };
}
