import { describe, expect, it } from 'vitest';

import { isAuthorized } from '../src/utils/webhook-auth';

describe('webhook authorization', () => {
  it('accepts only the configured secret', () => {
    expect(isAuthorized('Bearer s3cret', 's3cret')).toBe(true);
    expect(isAuthorized('Bearer other', 's3cret')).toBe(false);
    expect(isAuthorized('s3cret', 's3cret')).toBe(false);
    expect(isAuthorized(undefined, 's3cret')).toBe(false);
  });

  it('rejects everything when no secret is configured', () => {
    expect(isAuthorized('Bearer undefined', undefined)).toBe(false);
    expect(isAuthorized('Bearer ', '')).toBe(false);
  });
});
