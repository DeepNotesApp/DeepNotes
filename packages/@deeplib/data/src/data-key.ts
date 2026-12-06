import { dataHashes } from './data-hashes';
import type { DataKey } from './utils';

function hasOwn(object: object, key: string) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

/**
 * Checks a key that came from outside (a socket, a request): it must name a
 * prefix and a field that exist. The only place that turns text into a
 * `DataKey`, so everything after it can trust the type.
 */
export function parseDataKey(
  prefix: unknown,
  suffix: unknown,
  field: unknown,
): DataKey | undefined {
  if (
    typeof prefix !== 'string' ||
    typeof suffix !== 'string' ||
    typeof field !== 'string' ||
    !hasOwn(dataHashes, prefix)
  ) {
    return;
  }

  if (!hasOwn(dataHashes[prefix as keyof typeof dataHashes].fields, field)) {
    return;
  }

  // Both names were just found in `dataHashes`
  return [prefix, suffix, field] as DataKey;
}
