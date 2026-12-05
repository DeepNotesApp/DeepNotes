import { beforeEach, describe, expect, it, vi } from 'vitest';

const hget = vi.fn();
const insertPageUpdate = vi.fn();

vi.mock('../src/data', () => ({
  dataAbstraction: () => ({ hget }),
  insertPageUpdate: (...args: unknown[]) => insertPageUpdate(...args),
}));

import { CollabConnection } from '../src/connection';

// What the Durable Object keeps, as the connection reads it
let state: {
  invalidated: boolean;
  role: string | undefined;
  plan: string;
  free: boolean;
};

function createConnection(options: { signedIn?: boolean } = {}) {
  const listeners = new Map<string, (event: any) => unknown>();

  const socket = {
    addEventListener: (type: string, listener: (event: any) => unknown) => {
      listeners.set(type, listener);
    },
    send: vi.fn(),
    close: vi.fn(),
  };

  const room = {
    pageId: 'page-1',
    run: (fn: () => unknown) => fn(),
    removeConnection: vi.fn(),
    broadcastExcept: vi.fn(),
    awareness: { add: vi.fn(), list: () => [] },
  };

  const connection = new CollabConnection(
    room as any,
    socket as any,
    options.signedIn === false ? undefined : 'session-1',
  );

  if (options.signedIn !== false) {
    connection.userId = 'user-1';
  }

  return {
    room,
    socket,
    connection,
    receive: async (...bytes: number[]) => {
      await listeners.get('message')!({ data: new Uint8Array(bytes).buffer });
    },
  };
}

// DOC, SINGLE_UPDATE, update id 7, data [1, 2, 3]
const SINGLE_UPDATE = [0, 1, 7, 3, 1, 2, 3];
// AWARENESS, one update [9]
const AWARENESS = [1, 1, 1, 9];

beforeEach(() => {
  vi.clearAllMocks();

  state = { invalidated: false, role: 'member', plan: 'pro', free: false };

  insertPageUpdate.mockResolvedValue(5);

  hget.mockImplementation(async (hash: string, _id: string, field: string) => {
    if (hash === 'session' && field === 'invalidated') {
      return state.invalidated;
    }
    if (hash === 'user' && field === 'plan') {
      return state.plan;
    }
    if (hash === 'page' && field === 'group-id') {
      return 'group-1';
    }
    if (hash === 'page' && field === 'free') {
      return state.free;
    }
    if (hash === 'group-member' && field === 'role') {
      return state.role;
    }
  });
});

describe('who may change a page', () => {
  it('stores an update from an editor, tells the others, and acknowledges', async () => {
    const { receive, room, socket } = createConnection();

    await receive(...SINGLE_UPDATE);

    expect(insertPageUpdate).toHaveBeenCalledWith(
      'page-1',
      new Uint8Array([1, 2, 3]),
    );

    // Peers get the update message; the sender gets the acknowledgement
    expect(room.broadcastExcept).toHaveBeenCalledWith(
      new Uint8Array([0, 1, 3, 1, 2, 3]),
      expect.anything(),
    );
    expect(socket.send).toHaveBeenCalledWith(new Uint8Array([0, 2, 7]));
  });

  it.each(['owner', 'admin', 'moderator', 'member'])(
    'lets a %s edit',
    async (role) => {
      state.role = role;

      const { receive } = createConnection();

      await receive(...SINGLE_UPDATE);

      expect(insertPageUpdate).toHaveBeenCalled();
    },
  );

  it('ignores visitors who are not signed in', async () => {
    const { receive, room, socket } = createConnection({ signedIn: false });

    await receive(...SINGLE_UPDATE);
    await receive(...AWARENESS);

    expect(insertPageUpdate).not.toHaveBeenCalled();
    expect(room.broadcastExcept).not.toHaveBeenCalled();
    expect(socket.send).not.toHaveBeenCalled();
  });

  it.each([
    ['a viewer', { role: 'viewer' }],
    ['a user who is not a member', { role: undefined }],
    // Edit rights on a page that is not free need the pro plan
    ['a free plan user on a page that is not free', { plan: 'free' }],
  ])('ignores %s', async (_name, change) => {
    Object.assign(state, change);

    const { receive, room, socket } = createConnection();

    await receive(...SINGLE_UPDATE);
    await receive(...AWARENESS);

    expect(insertPageUpdate).not.toHaveBeenCalled();
    expect(room.broadcastExcept).not.toHaveBeenCalled();
    expect(room.awareness.add).not.toHaveBeenCalled();
    expect(socket.send).not.toHaveBeenCalled();
  });

  it('lets a free plan user edit a free page', async () => {
    Object.assign(state, { plan: 'free', free: true });

    const { receive } = createConnection();

    await receive(...SINGLE_UPDATE);

    expect(insertPageUpdate).toHaveBeenCalled();
  });

  it('closes the connection of an invalidated session, and stores nothing', async () => {
    state.invalidated = true;

    const { receive, room, socket, connection } = createConnection();

    await receive(...SINGLE_UPDATE);

    expect(insertPageUpdate).not.toHaveBeenCalled();
    expect(room.removeConnection).toHaveBeenCalledWith(connection);
    expect(socket.close).toHaveBeenCalledWith(1011);
  });

  it('passes awareness to the room, as received', async () => {
    const { receive, room } = createConnection();

    await receive(...AWARENESS);

    expect(room.awareness.add).toHaveBeenCalledWith([new Uint8Array([9])]);
    expect(room.broadcastExcept).toHaveBeenCalledWith(
      new Uint8Array(AWARENESS),
      expect.anything(),
    );
  });

  it('survives garbage: the connection stays open', async () => {
    const { receive, socket } = createConnection();

    await expect(receive(9)).resolves.toBeUndefined();
    await expect(receive(0, 9)).resolves.toBeUndefined();

    expect(socket.close).not.toHaveBeenCalled();
  });

  it('asks the database again only after the permissions grew old', async () => {
    vi.useFakeTimers();

    try {
      const { receive } = createConnection();

      await receive(...SINGLE_UPDATE);
      await receive(...SINGLE_UPDATE);

      const readsAfterTwo = hget.mock.calls.length;

      // Within the window: nothing more was read for the second message
      expect(readsAfterTwo).toBe(5);

      // A role removed meanwhile is noticed after the window
      state.role = 'viewer';

      vi.advanceTimersByTime(6000);

      await receive(...SINGLE_UPDATE);

      expect(insertPageUpdate).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});
