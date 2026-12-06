import { describe, expect, it } from 'vitest';

import { isSessionRejected } from '../src/features/auth/refresh-failure';

describe('isSessionRejected', () => {
  it('is true when the server answered UNAUTHORIZED or FORBIDDEN', () => {
    expect(isSessionRejected({ data: { code: 'UNAUTHORIZED' } })).toBe(true);
    expect(isSessionRejected({ data: { code: 'FORBIDDEN' } })).toBe(true);
  });

  it('is false when there was no answer or the server failed', () => {
    expect(isSessionRejected(new TypeError('Failed to fetch'))).toBe(false);
    expect(isSessionRejected({ data: { code: 'INTERNAL_SERVER_ERROR' } })).toBe(
      false,
    );
    expect(isSessionRejected({ data: null })).toBe(false);
    expect(isSessionRejected(null)).toBe(false);
    expect(isSessionRejected(undefined)).toBe(false);
  });
});
