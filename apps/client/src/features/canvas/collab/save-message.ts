import type { SaveState } from './websocket';

/** What to tell the user about their changes; nothing when all is well. */
export function saveMessage(state: SaveState): string | undefined {
  if (state.tooLarge) {
    return 'Some changes cannot be saved';
  }

  if (!state.connected) {
    return state.unsaved
      ? 'Offline: changes will be sent later'
      : 'Offline: reconnecting…';
  }

  return state.unsaved ? 'Saving…' : undefined;
}
