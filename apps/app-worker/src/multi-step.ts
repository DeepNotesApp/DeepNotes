import { parseCookies } from '@deeplib/workers/cookies';
import { startSodium } from '@deeplib/workers/sodium';
import sodium from 'libsodium-wrappers-sumo';
import { buildContext } from 'src/trpc/build-context';
import type {
  SocketLike,
  WebsocketRoutes,
} from 'src/utils/websocket-endpoints';
import { setWebsocketContextFactory } from 'src/utils/websocket-endpoints';
import { registerGroupsChangeUserRole } from 'src/websocket/groups/change-user-role';
import { registerGroupsJoinInvitationsAccept } from 'src/websocket/groups/join-invitations/accept';
import { registerGroupsJoinInvitationsCancel } from 'src/websocket/groups/join-invitations/cancel';
import { registerGroupsJoinInvitationsReject } from 'src/websocket/groups/join-invitations/reject';
import { registerGroupsJoinInvitationsSend } from 'src/websocket/groups/join-invitations/send';
import { registerGroupsJoinRequestsAccept } from 'src/websocket/groups/join-requests/accept';
import { registerGroupsJoinRequestsCancel } from 'src/websocket/groups/join-requests/cancel';
import { registerGroupsJoinRequestsReject } from 'src/websocket/groups/join-requests/reject';
import { registerGroupsJoinRequestsSend } from 'src/websocket/groups/join-requests/send';
import { registerGroupsMakePrivate } from 'src/websocket/groups/privacy/make-private';
import { registerGroupsRemoveUser } from 'src/websocket/groups/remove-user';
import { registerGroupsRotateKeys } from 'src/websocket/groups/rotate-keys';
import { registerPagesMove } from 'src/websocket/pages/move';
import { registerUsersChangePassword } from 'src/websocket/users/account/change-password';
import { registerUsersChangeEmailFinish } from 'src/websocket/users/account/email-change/finish';
import { registerUsersRotateKeys } from 'src/websocket/users/account/rotate-keys';

import { createRequestServices } from './services';

/**
 * The endpoints register themselves with `routes.get(url, options, handler)`
 * (`WebsocketRoutes`). This collects the handlers, to answer the upgrade
 * requests with them.
 */
type EndpointHandler = Parameters<WebsocketRoutes['get']>[2];

const endpoints = new Map<string, EndpointHandler>();

{
  const collector: WebsocketRoutes = {
    get: (url, _options, handler) => {
      endpoints.set(url, handler);
    },
  };

  registerUsersChangePassword(collector);
  registerUsersRotateKeys(collector);
  registerUsersChangeEmailFinish(collector);

  registerGroupsChangeUserRole(collector);
  registerGroupsRemoveUser(collector);
  registerGroupsRotateKeys(collector);
  registerGroupsMakePrivate(collector);

  registerGroupsJoinRequestsSend(collector);
  registerGroupsJoinRequestsCancel(collector);
  registerGroupsJoinRequestsReject(collector);
  registerGroupsJoinRequestsAccept(collector);

  registerGroupsJoinInvitationsSend(collector);
  registerGroupsJoinInvitationsCancel(collector);
  registerGroupsJoinInvitationsReject(collector);
  registerGroupsJoinInvitationsAccept(collector);

  registerPagesMove(collector);
}

setWebsocketContextFactory(({ req }) =>
  buildContext({ req, services: req.services }),
);

export function isMultiStepEndpoint(pathname: string) {
  return endpoints.has(pathname);
}

/**
 * One exchange is one WebSocket, which lives at most 30 seconds and needs its
 * own database connections: they are opened with it and closed after it.
 */
export async function handleMultiStep(request: Request, pathname: string) {
  startSodium();
  await sodium.ready;

  const handler = endpoints.get(pathname);

  if (handler == null) {
    return new Response('Not found.', { status: 404 });
  }

  const { 0: client, 1: server } = new WebSocketPair();

  server.accept();

  const request_ = createRequestServices();

  // Locks are let go after the exchange ends, which needs the connection
  const releasing = new Set<Promise<unknown>>();
  const usingLocks = request_.services.usingLocks;

  request_.services.usingLocks = ((...args: Parameters<typeof usingLocks>) => {
    const promise = usingLocks(...args);

    releasing.add(promise);

    void promise
      .catch(() => undefined)
      .finally(() => releasing.delete(promise));

    return promise;
  }) as typeof usingLocks;

  let cleanup: Promise<void> | undefined;

  const cleanUp = () =>
    (cleanup ??= (async () => {
      await Promise.allSettled([...releasing]);
      await request_.close().catch(() => undefined);
    })());

  const socket: SocketLike = {
    OPEN: 1,
    get readyState() {
      return server.readyState;
    },

    on(_event, listener) {
      server.addEventListener('message', (event) => {
        const data = event.data;

        // Each message runs with this exchange's connections
        void request_.run(() =>
          listener(
            typeof data === 'string'
              ? Buffer.from(data)
              : Buffer.from(data as ArrayBuffer),
          ),
        );
      });
    },

    send(data, callback) {
      try {
        server.send(data);
        callback?.();
      } catch (error) {
        callback?.(error as Error);
      }
    },

    close() {
      server.close(1000, 'Done');
      void cleanUp();
    },

    terminate() {
      server.close(1011, 'Terminated');
      void cleanUp();
    },
  };

  server.addEventListener('close', () => void cleanUp());
  server.addEventListener('error', () => void cleanUp());

  const headers: Record<string, string> = {};

  request.headers.forEach((value, key) => (headers[key] = value));

  const req = {
    headers,
    cookies: parseCookies(request.headers.get('cookie')),
    socket: {},
    trustedClientIp: request.headers.get('cf-connecting-ip') ?? '0.0.0.0',
    services: request_.services,
  };

  // The handler registers its message listener before its first await
  void request_
    .run(async () => await handler(socket, req))
    .catch((error) => {
      console.error(`Multi-step ${pathname}:`, error);

      socket.terminate();
    });

  return new Response(null, { status: 101, webSocket: client });
}
