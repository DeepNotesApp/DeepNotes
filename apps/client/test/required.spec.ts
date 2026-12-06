import { describe, expect, it } from 'vitest';

import { required } from '../src/shared/utils/required';

describe('required', () => {
  it('answers what is there, falsy values included', () => {
    expect(required(0, 'a number')).toBe(0);
    expect(required('', 'a text')).toBe('');
    expect(required(false, 'a flag')).toBe(false);
  });

  it('fails, saying what was missing', () => {
    expect(() => required(null, 'the keyring')).toThrow('Missing the keyring');
    expect(() => required(undefined, 'the note')).toThrow('Missing the note');
  });
});
