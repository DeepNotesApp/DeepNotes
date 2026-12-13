/**
 * The app server's procedures and multi-step endpoints over a throwaway
 * Postgres, inside the test process, with a `WebSocket` that reaches them. The
 * client's code runs against them as it is, so the two sides of a multi-step
 * operation cannot drift apart unnoticed. Needs `scripts/test-integration.sh`.
 */
import type { WebsocketRoutes } from '../../../app-server/src/utils/websocket-endpoints';
import { stubSecrets } from '../../../app-server/test/support/world';

export const SERVER_URL = 'http://server.test/trpc';

export async function startServer() {
  stubSecrets();

  const [
    data,
    { PostgresRateLimitStore },
    { knexRunner },
    locks,
    { buildContext },
    endpoints,
    { appRouter },
    { default: sodium },
    { registerGroupsJoinInvitationsSend },
    { registerGroupsJoinInvitationsAccept },
    { registerGroupsRemoveUser },
    { registerGroupsMakePrivate },
    { registerGroupsRotateKeys },
    { registerPagesMove },
    { registerUsersChangePassword },
    { registerUsersRotateKeys },
  ] = await Promise.all([
    import('../../../../packages/@deeplib/data/test/support/data'),
    import('@deeplib/data'),
    import('@stdlib/db'),
    import('@stdlib/locks'),
    import('../../../app-server/src/trpc/build-context'),
    import('../../../app-server/src/utils/websocket-endpoints'),
    import('../../../app-server/src/trpc/router'),
    import('libsodium-wrappers-sumo'),
    import('../../../app-server/src/websocket/groups/join-invitations/send'),
    import('../../../app-server/src/websocket/groups/join-invitations/accept'),
    import('../../../app-server/src/websocket/groups/remove-user'),
    import('../../../app-server/src/websocket/groups/privacy/make-private'),
    import('../../../app-server/src/websocket/groups/rotate-keys'),
    import('../../../app-server/src/websocket/pages/move'),
    import('../../../app-server/src/websocket/users/account/change-password'),
    import('../../../app-server/src/websocket/users/account/rotate-keys'),
  ]);

  await sodium.ready;

  const knex = data.getKnex();
  const locker = new locks.PostgresLocker(knexRunner(knex));
  // Locks are let go after the exchange ends, which needs the connections
  const releasing = new Set<Promise<unknown>>();

  const services = {
    rateLimits: new PostgresRateLimitStore(knexRunner(knex)),
    dataAbstraction: data.dataAbstraction(),
    usingLocks: ((resources, routine, signals) => {
      const promise = locks.usingLocks(locker, resources, routine, signals);

      releasing.add(promise);
      void promise
        .catch(() => undefined)
        .finally(() => releasing.delete(promise));

      return promise;
    }) as typeof import('@stdlib/locks').usingLocks extends (
      locker: any,
      ...args: infer Args
    ) => infer Result
      ? (...args: Args) => Result
      : never,
  };

  /** The browser's cookie jar: what the server last set */
  const cookies: Record<string, string> = {};

  const request = () => ({
    headers: {},
    cookies: { ...cookies },
    socket: { remoteAddress: '203.0.113.1' },
  });

  const routes: WebsocketRoutes = new Map();

  registerGroupsJoinInvitationsSend(routes);
  registerGroupsJoinInvitationsAccept(routes);
  registerGroupsRemoveUser(routes);
  registerGroupsMakePrivate(routes);
  registerGroupsRotateKeys(routes);
  registerPagesMove(routes);
  registerUsersChangePassword(routes);
  registerUsersRotateKeys(routes);

  endpoints.setWebsocketContextFactory(({ req }) =>
    buildContext({ req, services: req.services }),
  );

  class ServerSocket extends EventTarget {
    binaryType = 'arraybuffer';

    private readonly _listeners: ((message: Buffer) => unknown)[] = [];
    private readonly _closeListeners: (() => unknown)[] = [];
    private _open = true;

    constructor(url: string) {
      super();

      const { pathname } = new URL(url);
      const handler = routes.get(pathname);

      if (handler == null) {
        throw new Error(`No endpoint at ${pathname}`);
      }

      const close = () => this.close();
      const listeners = this._listeners;
      const closeListeners = this._closeListeners;

      void handler(
        {
          OPEN: 1,
          readyState: 1,
          on(event: string, listener: (message: Buffer) => unknown) {
            if (event === 'close') {
              closeListeners.push(listener as () => unknown);
            } else {
              listeners.push(listener);
            }
          },
          send: (message, callback) => {
            const copy = new Uint8Array(message).slice();

            setTimeout(() =>
              this.dispatchEvent(
                Object.assign(new Event('message'), { data: copy.buffer }),
              ),
            );
            callback?.();
          },
          close,
          terminate: close,
        },
        { ...request(), services },
      );

      setTimeout(() => this.dispatchEvent(new Event('open')));
    }

    send(message: Uint8Array) {
      const copy = Buffer.from(message);

      for (const listener of this._listeners) {
        void listener(copy);
      }
    }

    close() {
      if (!this._open) {
        return;
      }

      this._open = false;

      for (const listener of this._closeListeners) {
        void listener();
      }
    }
  }

  return {
    knex,
    dataAbstraction: services.dataAbstraction,
    WebSocket: ServerSocket,

    /** The procedures, as the signed-in browser (or a visitor) calls them */
    caller: () =>
      appRouter.createCaller(
        buildContext({
          req: request(),
          res: {
            setCookie: (name: string, value: string) => (cookies[name] = value),
            clearCookie: (name: string) => delete cookies[name],
          },
          services,
        }),
      ),

    signOut() {
      for (const name of Object.keys(cookies)) {
        delete cookies[name];
      }
    },

    async stop() {
      await Promise.allSettled([...releasing]);
      await knex.destroy();
    },
  };
}

export type TestServer = Awaited<ReturnType<typeof startServer>>;
