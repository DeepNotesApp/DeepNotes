import type { ZxcvbnResult } from '@zxcvbn-ts/core';

// The dictionaries weigh about 1.7 MB: they are loaded the first time a
// password is checked, not with the app (see zxcvbn-core.ts).
export async function zxcvbn(password: string): Promise<ZxcvbnResult> {
  return (await import('./zxcvbn-core')).zxcvbn(password);
}
