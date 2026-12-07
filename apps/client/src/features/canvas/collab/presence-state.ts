import { isPlainObject } from 'lodash';

/** What one client says about itself to the others on a page. */
export interface PresenceState {
  user: {
    id: string;
    name?: string;
    color?: string;
  };
}

/**
 * What this app writes into the awareness. The editors add a `cursor` field of
 * their own beside it. `selection` is never filled: it is sent because clients
 * already deployed ignore a state without it.
 */
export function localPresenceState(user: PresenceState['user']) {
  return { user: { ...user }, selection: {} };
}

/**
 * The state another client sent, if it has the shape the views rely on. It
 * comes from the network, so anything may arrive.
 */
export function parsePresenceState(value: unknown): PresenceState | undefined {
  if (!isPlainObject(value)) {
    return;
  }

  const { user } = value as Record<string, unknown>;

  if (
    !isPlainObject(user) ||
    typeof (user as Record<string, unknown>).id !== 'string'
  ) {
    return;
  }

  return value as PresenceState;
}
