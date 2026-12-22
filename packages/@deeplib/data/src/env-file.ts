import { existsSync } from 'fs';

/**
 * Reads a checkout's `.env` into `process.env`, for a command run by hand. Only
 * when the environment names no database: settings meant for another one (such
 * as a remote `POSTGRES_URL`) must never be completed with local ones, which
 * turn TLS off. What is already set wins. Returns whether the file was read.
 */
export function loadLocalEnvFile(path: string): boolean {
  if (
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_HOST ||
    !existsSync(path)
  ) {
    return false;
  }

  process.loadEnvFile(path);

  return true;
}
