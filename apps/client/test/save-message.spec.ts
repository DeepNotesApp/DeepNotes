import { describe, expect, it } from 'vitest';

import { saveMessage } from '../src/features/canvas/collab/save-message';

describe('saveMessage', () => {
  it.each([
    [{ connected: true, unsaved: false, tooLarge: false }, undefined],
    [{ connected: true, unsaved: true, tooLarge: false }, 'Saving…'],
    [
      { connected: false, unsaved: true, tooLarge: false },
      'Offline: changes will be sent later',
    ],
    [
      { connected: false, unsaved: false, tooLarge: false },
      'Offline: reconnecting…',
    ],
    [
      { connected: true, unsaved: true, tooLarge: true },
      'Some changes cannot be saved',
    ],
  ])('%o', (state, message) => {
    expect(saveMessage(state)).toBe(message);
  });
});
