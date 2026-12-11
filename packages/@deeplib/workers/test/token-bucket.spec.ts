import { describe, expect, it } from 'vitest';

import { TokenBucket } from '../src/token-bucket';

describe('TokenBucket', () => {
  it('allows a burst up to its capacity, then what time gave back', () => {
    let now = 0;
    const bucket = new TokenBucket(10, 2, () => now);

    expect(bucket.take(10)).toBe(true);
    expect(bucket.take()).toBe(false);

    now = 1000;
    expect(bucket.take(2)).toBe(true);
    expect(bucket.take()).toBe(false);
  });

  it('never holds more than its capacity', () => {
    let now = 0;
    const bucket = new TokenBucket(10, 2, () => now);

    now = 3_600_000;
    expect(bucket.take(11)).toBe(false);
    expect(bucket.take(10)).toBe(true);
  });
});
