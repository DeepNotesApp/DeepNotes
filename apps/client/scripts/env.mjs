// The settings of a build: read from the environment, then from `.env`, then
// from the file of the mode (`.env.prod`, or the dev ones when DEV is set).
// What is already set wins.
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import dotenv from 'dotenv';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

// Whatever is listed here is written into the files that browsers download, so
// never add a secret. Server settings must stay out.
const PUBLIC_ENV = [
  'DEV',
  'STAGING',
  'HOST',
  'CLIENT_PORT',
  'APP_SERVER_URL',
  'REALTIME_SERVER_URL',
  'COLLAB_SERVER_URL',
  'SEND_EMAILS',
  'TURNSTILE_SITE_KEY',
];

export function loadEnv() {
  const base = dotenv.config({ path: resolve(repo, '.env') }).parsed;
  const mode = !base?.DEV ? 'prod' : base.PRODEV ? 'prodev' : 'dev';

  dotenv.config({ path: resolve(repo, `.env.${mode}`) });

  return process.env;
}

/**
 * What the code reads as `process.env.X`, replaced by its value while building
 * (Vite's `define`). The shared packages read the same names in the Workers,
 * where the variables are real, so the client keeps the spelling.
 * @param {{ server: boolean; production: boolean }} build
 */
export function defineEnv({ server, production }) {
  const env = loadEnv();

  const values = {
    // From the settings, not from the kind of build: a build can be made to
    // run against the local servers. The dev server is always DEV.
    ...Object.fromEntries(PUBLIC_ENV.map((name) => [name, env[name]])),
    ...(production ? {} : { DEV: env.DEV || 'true' }),

    PROD: production,
    CLIENT: !server,
    SERVER: server,
  };

  return {
    // A name that is not listed is undefined in a browser, not an error. (Real
    // variables stay readable while rendering, which runs in Node.)
    ...(server ? {} : { 'process.env': '{}' }),

    ...Object.fromEntries(
      Object.entries(values).map(([name, value]) => [
        `process.env.${name}`,
        value === undefined ? 'undefined' : JSON.stringify(value),
      ]),
    ),
  };
}
