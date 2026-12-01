import { describe, expect, it } from 'vitest';

import {
  isSettableValueSizeAllowed,
  MAX_SETTABLE_VALUE_BYTES,
} from '../src/value-size';

describe('settable value size', () => {
  it('accepts what the app really stores', () => {
    expect(isSettableValueSizeAllowed(new Uint8Array(2000))).toBe(true);
    expect(isSettableValueSizeAllowed(true)).toBe(true);
    expect(isSettableValueSizeAllowed(null)).toBe(true);
    expect(isSettableValueSizeAllowed(undefined)).toBe(true);
  });

  it('accepts a value right at the limit and refuses one just over', () => {
    // msgpack adds a small header to the bytes
    const header = 5;

    expect(
      isSettableValueSizeAllowed(
        new Uint8Array(MAX_SETTABLE_VALUE_BYTES - header),
      ),
    ).toBe(true);
    expect(
      isSettableValueSizeAllowed(
        new Uint8Array(MAX_SETTABLE_VALUE_BYTES - header + 1),
      ),
    ).toBe(false);
  });

  it('refuses huge values of any kind', () => {
    expect(isSettableValueSizeAllowed(new Uint8Array(10 * 1048576))).toBe(
      false,
    );
    expect(
      isSettableValueSizeAllowed('x'.repeat(MAX_SETTABLE_VALUE_BYTES)),
    ).toBe(false);
    expect(
      isSettableValueSizeAllowed(Array.from({ length: 300000 }, (_, i) => i)),
    ).toBe(false);
  });

  it('refuses what cannot be packed', () => {
    const circular: any = {};
    circular.self = circular;

    expect(isSettableValueSizeAllowed(circular)).toBe(false);
  });
});
