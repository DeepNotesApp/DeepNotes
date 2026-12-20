import {
  HEARD_FROM_OPTIONS,
  normalizeHeardFrom,
  normalizeSignupRef,
} from './signup-source';

describe('normalizeSignupRef', () => {
  it('keeps a valid tag as it is', () => {
    expect(normalizeSignupRef('hn-show')).toBe('hn-show');
    expect(normalizeSignupRef('a_b-9')).toBe('a_b-9');
    expect(normalizeSignupRef('x'.repeat(32))).toBe('x'.repeat(32));
  });

  it('drops what is not exactly a tag, without repairing it', () => {
    for (const value of [
      '',
      'x'.repeat(33),
      'HN-Show',
      ' hn',
      'hn ',
      'a b',
      'a.b',
      'a@b.com',
      'a\nb',
      'a/b',
      '<script>',
      'ação',
    ]) {
      expect(normalizeSignupRef(value)).toBeNull();
    }
  });

  it('drops what is not text', () => {
    for (const value of [undefined, null, 1, true, {}, ['hn'], ['a', 'b']]) {
      expect(normalizeSignupRef(value)).toBeNull();
    }
  });

  it('does not let a line break past the end anchor', () => {
    // `$` alone would accept a trailing newline in some engines
    expect(normalizeSignupRef('hn\n')).toBeNull();
  });
});

describe('normalizeHeardFrom', () => {
  it('accepts exactly the options', () => {
    for (const option of HEARD_FROM_OPTIONS) {
      expect(normalizeHeardFrom(option)).toBe(option);
    }
  });

  it('drops anything else', () => {
    for (const value of [
      '',
      'Search',
      'twitter',
      null,
      undefined,
      3,
      ['search'],
    ]) {
      expect(normalizeHeardFrom(value)).toBeNull();
    }
  });
});
