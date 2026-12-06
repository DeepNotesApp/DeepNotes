import { describe, expect, it } from 'vitest';

import {
  emptyLocalPresenceState,
  mergePresenceState,
  parsePresenceState,
} from '../src/features/canvas/collab/presence-state';

describe('mergePresenceState', () => {
  it('merges objects deeply and replaces lists', () => {
    const state = { a: { x: 1, y: [1, 2] }, b: 1 };

    expect(mergePresenceState(state, { a: { y: [3] } })).toEqual({
      a: { x: 1, y: [3] },
      b: 1,
    });
  });

  it('fills in the user once it is known', () => {
    const state = mergePresenceState(emptyLocalPresenceState(), {
      user: { id: 'u1', name: 'Ada' },
    });

    expect(state).toEqual({ user: { id: 'u1', name: 'Ada' }, selection: {} });
  });
});

describe('parsePresenceState', () => {
  it('accepts what the views rely on', () => {
    const state = { user: { id: 'u1' }, selection: { n1: true } };

    expect(parsePresenceState(state)).toBe(state);
  });

  it.each([
    undefined,
    null,
    'text',
    {},
    { user: {}, selection: {} },
    { user: { id: 1 }, selection: {} },
    { user: { id: 'u1' } },
    { user: { id: 'u1' }, selection: [] },
  ])('refuses %j', (value) => {
    expect(parsePresenceState(value)).toBeUndefined();
  });
});
