import { describe, expect, it } from 'vitest';

import { concatUint8Arrays, equalUint8Arrays } from '../src/bytes';
import { maxEmailLength, w3cEmailRegex } from '../src/emails';
import { lerp, map, minmax, posMod } from '../src/math';
import { isNanoID, nanoidLength, nanoidToBytes } from '../src/nanoid';
import { rangeCount, rangeStop } from '../src/range';
import { padZeroes, pluralS, splitStr } from '../src/string';
import { isNumeric, merge, once } from '../src/utils';

describe('math', () => {
  it('lerp', () => {
    expect(lerp(10, 20, 0)).toBe(10);
    expect(lerp(10, 20, 1)).toBe(20);
    expect(lerp(10, 20, 0.25)).toBe(12.5);
    expect(lerp(10, 20, 2)).toBe(30);
  });

  it('map', () => {
    expect(map(5, 0, 10, 0, 100)).toBe(50);
    expect(map(0, 0, 10, 100, 200)).toBe(100);
    expect(map(10, 0, 10, 100, 0)).toBe(0);
  });

  it('minmax clamps both ways', () => {
    expect(minmax(5, 0, 10)).toBe(5);
    expect(minmax(-5, 0, 10)).toBe(0);
    expect(minmax(15, 0, 10)).toBe(10);
  });

  it('posMod is never negative, unlike %', () => {
    expect(-1 % 5).toBe(-1);
    expect(posMod(-1, 5)).toBe(4);
    expect(posMod(-10, 5)).toBe(0);
    expect(posMod(7, 5)).toBe(2);
  });
});

describe('ranges', () => {
  it('rangeStop includes both ends', () => {
    expect(rangeStop(1, 4)).toEqual([1, 2, 3, 4]);
    expect(rangeStop(0, 10, 5)).toEqual([0, 5, 10]);
  });

  it('rangeCount makes as many as asked', () => {
    expect(rangeCount(5, 3)).toEqual([5, 6, 7]);
    expect(rangeCount(0, 3, 10)).toEqual([0, 10, 20]);
    expect(rangeCount(0, 0)).toEqual([]);
  });
});

describe('strings', () => {
  it('splitStr keeps the rest in the last part when there is a limit', () => {
    expect(splitStr('a:b:c:d', ':')).toEqual(['a', 'b', 'c', 'd']);
    expect(splitStr('a:b:c:d', ':', 2)).toEqual(['a', 'b:c:d']);
    expect(splitStr('a:b', ':', 5)).toEqual(['a', 'b']);
    expect(splitStr('user:session:x:y', ':', 3)).toEqual([
      'user',
      'session',
      'x:y',
    ]);
  });

  it('padZeroes', () => {
    expect(padZeroes(7, 3)).toBe('007');
    expect(padZeroes('42', 4)).toBe('0042');
    // It never makes a number shorter than it is... but it cuts: keep the end
    expect(padZeroes(12345, 3)).toBe('345');
  });

  it('pluralS', () => {
    expect(pluralS(1)).toBe('');
    expect(pluralS(0)).toBe('s');
    expect(pluralS(2)).toBe('s');
  });
});

describe('bytes', () => {
  it('compares by content', () => {
    expect(
      equalUint8Arrays(new Uint8Array([1, 2]), new Uint8Array([1, 2])),
    ).toBe(true);
    expect(
      equalUint8Arrays(new Uint8Array([1, 2]), new Uint8Array([1, 3])),
    ).toBe(false);
    expect(equalUint8Arrays(new Uint8Array([1]), new Uint8Array([1, 0]))).toBe(
      false,
    );
    expect(equalUint8Arrays(new Uint8Array(), new Uint8Array())).toBe(true);
  });

  it('concatenates in order, into a new array', () => {
    const a = new Uint8Array([1, 2]);
    const result = concatUint8Arrays(a, new Uint8Array(), new Uint8Array([3]));

    expect(Array.from(result)).toEqual([1, 2, 3]);

    result[0] = 9;

    expect(a[0]).toBe(1);
    expect(concatUint8Arrays().length).toBe(0);
  });
});

describe('ids', () => {
  const ALPHABET =
    'useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict';

  const newId = (random: () => number) =>
    Array.from(
      { length: nanoidLength },
      () => ALPHABET[Math.floor(random() * 64)],
    ).join('');

  // Six bits per character, the first character in the lowest bits
  function reference(id: string) {
    const bits: number[] = [];

    for (const char of id) {
      const value = ALPHABET.indexOf(char);

      for (let bit = 0; bit < 6; bit++) {
        bits.push((value >> bit) & 1);
      }
    }

    const bytes = new Uint8Array(16);

    bits.forEach((bit, i) => {
      bytes[i >> 3] |= bit << (i & 7);
    });

    return bytes;
  }

  it('recognises ids by their shape', () => {
    expect(isNanoID('V1StGXR8_Z5jdHi6B-myT')).toBe(true);
    expect(isNanoID('short')).toBe(false);
    expect(isNanoID('V1StGXR8_Z5jdHi6B-myTx')).toBe(false);
    expect(isNanoID('V1StGXR8_Z5jdHi6B myT')).toBe(false);
    expect(isNanoID('V1StGXR8_Z5jdHi6B-my/')).toBe(false);
    expect(isNanoID('')).toBe(false);
  });

  it('turns an id into 16 bytes without losing a bit', () => {
    let seed = 1;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };

    for (let i = 0; i < 200; i++) {
      const id = newId(random);

      expect(Array.from(nanoidToBytes(id))).toEqual(Array.from(reference(id)));
    }
  });

  it('gives different bytes to ids that differ in one character', () => {
    const id = 'V1StGXR8_Z5jdHi6B-myT';

    for (let i = 0; i < nanoidLength; i++) {
      const other =
        id.slice(0, i) + (id[i] === 'a' ? 'b' : 'a') + id.slice(i + 1);

      expect(Array.from(nanoidToBytes(other))).not.toEqual(
        Array.from(nanoidToBytes(id)),
      );
    }
  });
});

describe('the address pattern', () => {
  it.each([
    'user@example.com',
    'first.last+tag@sub.example.co.uk',
    "o'brien@example.com",
    'a@b',
    'x_y-z@example-site.org',
  ])('accepts %s', (email) => {
    expect(w3cEmailRegex.test(email)).toBe(true);
  });

  it.each([
    '',
    'plain',
    '@example.com',
    'user@',
    'user@@example.com',
    'user@exam ple.com',
    'user @example.com',
    'user@-example.com',
    'user@example-.com',
    'user@example..com',
    'user@.example.com',
    'us(er@example.com',
    'user@example.com\n',
    'user@example.com,other@example.com',
    '"quoted"@example.com',
    'user@[127.0.0.1]',
    `user@${'a'.repeat(64)}.com`,
  ])('refuses %j', (email) => {
    expect(w3cEmailRegex.test(email)).toBe(false);
  });

  it('is fast on hostile input: no catastrophic backtracking', () => {
    const hostile = `a@${'a-'.repeat(5000)}!`;

    const start = performance.now();

    w3cEmailRegex.test(hostile);

    expect(performance.now() - start).toBeLessThan(200);
  });

  it('has a length limit that the pattern itself does not enforce', () => {
    const tooLong = `${'a'.repeat(maxEmailLength)}@example.com`;

    // Callers must check the length as well as the pattern
    expect(w3cEmailRegex.test(tooLong)).toBe(true);
    expect(tooLong.length).toBeGreaterThan(maxEmailLength);
  });
});

describe('utils', () => {
  it('isNumeric accepts numbers and numeric strings, not junk', () => {
    expect(isNumeric(5)).toBe(true);
    expect(isNumeric('5.5')).toBe(true);
    expect(isNumeric('abc')).toBe(false);
    expect(isNumeric(NaN)).toBe(false);
    expect(isNumeric(Infinity)).toBe(false);
    expect(isNumeric('')).toBe(false);
    expect(isNumeric(null)).toBe(false);
  });

  it('once runs the function one time and remembers the answer', () => {
    let calls = 0;

    const f = once((x: number) => {
      calls++;
      return x * 2;
    });

    expect(f(2)).toBe(4);
    expect(f(10)).toBe(4);
    expect(calls).toBe(1);
  });

  it('once runs again after a failure, instead of answering undefined forever', () => {
    let calls = 0;

    const f = once(() => {
      calls++;

      if (calls === 1) {
        throw new Error('not ready');
      }

      return 'ready';
    });

    expect(() => f()).toThrow('not ready');
    expect(f()).toBe('ready');
    expect(f()).toBe('ready');
    expect(calls).toBe(2);
  });

  it('merge', () => {
    expect(merge({ a: 1 }, { b: 2 }, { a: 3 })).toEqual({ a: 3, b: 2 });
  });
});
