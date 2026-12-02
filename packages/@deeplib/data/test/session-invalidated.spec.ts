import { describe, expect, it } from 'vitest';

import { invalidated } from '../src/data-hashes/session/invalidated';

const get = (model: any) =>
  invalidated.get!({ model, suffix: 's', dataAbstraction: {} as any });

describe('session invalidated field', () => {
  it('treats a session that does not exist as invalidated', () => {
    expect(get(undefined)).toBe(true);
    expect(get(null)).toBe(true);
  });

  it('follows the stored value otherwise', () => {
    expect(get({ invalidated: true })).toBe(true);
    expect(get({ invalidated: false })).toBe(false);
    expect(get({})).toBe(false);
  });
});
