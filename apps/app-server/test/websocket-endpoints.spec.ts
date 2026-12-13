import { pack } from 'msgpackr';
import type {
  SocketLike,
  WebsocketRoutes,
} from 'src/utils/websocket-endpoints';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { stubSecrets } from './support/world';

/** One exchange over a fake socket, past sign-in */
async function exchange(steps: (() => Promise<unknown>)[]) {
  // Imported here: these read their secrets as they load
  const { createWebsocketEndpoint, defineStep, setWebsocketContextFactory } =
    await import('../src/utils/websocket-endpoints');
  const { generateTokens } = await import('../src/utils/jwt');
  const { accessToken } = generateTokens({
    userId: 'user-1',
    sessionId: 'session-1',
    refreshCode: 'code',
    rememberSession: false,
  });

  setWebsocketContextFactory(
    () =>
      ({
        req: { cookies: { loggedIn: 'true', accessToken } },
        dataAbstraction: { hget: async () => false },
      }) as never,
  );

  let locked = false;
  const routes: WebsocketRoutes = new Map();

  createWebsocketEndpoint<unknown, undefined>({
    routes,
    url: '/test',
    async lockCommunication({ communicate }) {
      locked = true;

      try {
        await communicate(undefined, []);
      } finally {
        locked = false;
      }
    },
    steps: steps.map((run) => defineStep(z.object({}), run)),
  });

  const listeners: Record<string, (message?: Buffer) => unknown> = {};
  const socket: SocketLike = {
    OPEN: 1,
    readyState: 1,
    on: (event: string, listener: (message: Buffer) => unknown) => {
      listeners[event] = listener as (message?: Buffer) => unknown;
    },
    send: vi.fn(),
    close: vi.fn(),
    terminate: vi.fn(),
  };

  await routes.get('/test')!(socket, {} as never);

  return {
    locked: () => locked,
    message: () => void listeners.message(Buffer.from(pack({}))),
    disconnect: () => void listeners.close(),
  };
}

const settled = () => new Promise((resolve) => setTimeout(resolve, 10));

describe('a multi-step exchange whose other side leaves', () => {
  beforeAll(() => stubSecrets());
  afterAll(() => vi.unstubAllEnvs());

  it('lets go of its locks', async () => {
    const { locked, message, disconnect } = await exchange([
      async () => 1,
      async () => 2,
    ]);

    message();
    await settled();
    expect(locked()).toBe(true);

    disconnect();
    await settled();
    expect(locked()).toBe(false);
  });

  it('lets a step that is running finish under them', async () => {
    let finish!: () => void;
    const running = new Promise<void>((resolve) => (finish = resolve));

    const { locked, message, disconnect } = await exchange([
      () => running,
      async () => 2,
    ]);

    message();
    await settled();

    disconnect();
    await settled();
    expect(locked()).toBe(true);

    finish();
    await settled();
    expect(locked()).toBe(false);
  });
});
