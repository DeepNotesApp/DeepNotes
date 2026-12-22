/** What the account CLI refuses before it connects or writes. Pure. */
import { randomBytes } from 'node:crypto';

export type TargetName = 'local' | 'production';

const LOCAL_HOST =
  /^(localhost|127\.\d+\.\d+\.\d+|\[?::1\]?|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|host\.docker\.internal)$/i;

/** The host a service given these variables connects to (see getKnexConfig) */
export function databaseHost(env: Record<string, string | undefined>) {
  if (!env.POSTGRES_URL) {
    return env.POSTGRES_HOST || undefined;
  }

  try {
    const url = new URL(env.POSTGRES_URL);

    // The driver lets `?host=` win over the address
    return url.searchParams.get('host') || url.hostname || undefined;
  } catch {
    return undefined;
  }
}

/**
 * Why these variables may not be used as `target`, or null. The person says which
 * database they mean and the file must agree: a mislabelled file would otherwise
 * change production while they believe it is a test one. Never includes a value.
 */
export function targetProblem(
  target: TargetName,
  env: Record<string, string | undefined>,
) {
  const host = databaseHost(env);

  if (host == null) {
    return 'no database is set (POSTGRES_URL or POSTGRES_HOST)';
  }

  const local = LOCAL_HOST.test(host);

  if (target === 'local' && !local) {
    return 'the local environment points at a database that is not on this machine or network';
  }

  if (target === 'production' && local) {
    return 'the production environment points at a local database';
  }

  if (target === 'production' && env.POSTGRES_SSL === 'false') {
    return 'POSTGRES_SSL is false: production is not reached without encryption';
  }

  return null;
}

// Domains that RFC 2606 and 6761 reserve: no mailbox exists there, so an account
// with such an address is nobody's, and nothing can be delivered to it
const RESERVED_DOMAIN =
  /@([a-z0-9-]+\.)*(invalid|test|example|example\.com|example\.net|example\.org)$/;

export const isReservedEmail = (email: string) =>
  RESERVED_DOMAIN.test(email.toLowerCase());

/** An address nobody can guess, so nobody can lock it out by guessing at it */
export const newTestEmail = () =>
  `canary-${randomBytes(8).toString('hex')}@deepnotes.invalid`;

export const newPassword = () => randomBytes(24).toString('base64url');

export const MIN_PASSWORD_LENGTH = 16;
