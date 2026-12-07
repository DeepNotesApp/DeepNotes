import { describe, expect, it } from 'vitest';

import {
  localPresenceState,
  parsePresenceState,
} from '../src/features/canvas/collab/presence-state';

describe('parsePresenceState', () => {
  it('accepts what the views rely on, whatever else is there', () => {
    const state = { user: { id: 'u1' }, cursor: null };

    expect(parsePresenceState(state)).toBe(state);
  });

  it('accepts what this app sends', () => {
    const state = localPresenceState({ id: 'u1', name: 'Ada' });

    expect(parsePresenceState(state)).toBe(state);
  });

  it.each([undefined, null, 'text', {}, { user: {} }, { user: { id: 1 } }])(
    'refuses %j',
    (value) => {
      expect(parsePresenceState(value)).toBeUndefined();
    },
  );
});
