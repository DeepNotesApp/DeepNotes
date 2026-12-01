/**
 * Returns a signing secret, refusing to start without a real one.
 *
 * fast-jwt skips checking signatures when its key is an empty string, which
 * would let anyone forge a session. A missing variable must stop the server,
 * not silently turn verification off.
 */
export function requireSecret(name: string, value: string | undefined) {
  if (value == null || value.trim() === '') {
    throw new Error(`${name} must be set to a non-empty secret.`);
  }

  return value;
}
