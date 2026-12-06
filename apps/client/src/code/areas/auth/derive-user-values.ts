import { appStorages } from 'src/code/app-storages';
import { deriveUserValues } from 'src/code/crypto';

/**
 * `deriveUserValues` for this device: keys come from the lowercase address,
 * except for some old accounts, and logging in remembers whether this is one
 * of them.
 */
export function deriveDeviceUserValues(
  input: Parameters<typeof deriveUserValues>[0],
) {
  return deriveUserValues({
    ...input,
    keepEmailCase:
      input.keepEmailCase ??
      appStorages.current.getItem('caseSensitiveEmail') === input.email,
  });
}
