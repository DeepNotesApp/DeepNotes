import { describe, expect, it } from 'vitest';

import { requireSecret } from '../src/utils/require-secret';

// fast-jwt skips checking signatures when its key is an empty string, so a
// missing or blank secret must stop the server instead of reaching it.
describe('signing secrets', () => {
  it('are returned when set', () => {
    expect(requireSecret('X', 'abc')).toBe('abc');
  });

  it.each([undefined, '', '   ', '\n'])('refuse %j', (value) => {
    expect(() => requireSecret('X', value)).toThrow('X must be set');
  });
});
