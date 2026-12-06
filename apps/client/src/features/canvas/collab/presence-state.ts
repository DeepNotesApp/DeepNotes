import { isArray, isPlainObject, mergeWith } from 'lodash';

/** What one client says about itself to the others on a page. */
export interface PresenceState {
  user: {
    id: string;
    name?: string;
    color?: string;
  };

  selection: Record<string, boolean>;
}

/** What a client knows of itself before its user is known. */
export interface LocalPresenceState {
  user: Partial<PresenceState['user']>;
  selection: Record<string, boolean>;
}

export function emptyLocalPresenceState(): LocalPresenceState {
  return { user: {}, selection: {} };
}

/** Merges `changes` into `state`; a list in `changes` replaces the old one. */
export function mergePresenceState<T extends object>(
  state: T,
  changes: object,
): T {
  return mergeWith(state, changes, (_value, srcValue) =>
    isArray(srcValue) ? srcValue : undefined,
  );
}

/**
 * The state another client sent, if it has the shape the views rely on. It
 * comes from the network, so anything may arrive.
 */
export function parsePresenceState(value: unknown): PresenceState | undefined {
  if (!isPlainObject(value)) {
    return;
  }

  const { user, selection } = value as Record<string, unknown>;

  if (
    !isPlainObject(user) ||
    typeof (user as Record<string, unknown>).id !== 'string'
  ) {
    return;
  }

  if (!isPlainObject(selection)) {
    return;
  }

  return value as PresenceState;
}
