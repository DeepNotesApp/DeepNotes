import { pack, unpack } from 'msgpackr';

describe('msgpackr on this Node.js version', () => {
  // The locked msgpackr throws on Node.js 24 for strings over 64 characters
  it('round-trips long strings', () => {
    const value = ['x'.repeat(100), 'y'.repeat(5000)];

    expect(unpack(pack(value))).toEqual(value);
  });
});
