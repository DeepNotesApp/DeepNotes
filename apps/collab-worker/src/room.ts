import { createWorkerKnex, withKnex } from '@deeplib/workers/knex';
import { knexRunner } from '@stdlib/db';
import type { Locker } from '@stdlib/locks';
import { PostgresLocker } from '@stdlib/locks';
import { mainLogger } from '@stdlib/misc';
import { DurableObject } from 'cloudflare:workers';
import type { Knex } from 'knex';

import { AwarenessStore } from './awareness';
import { CollabConnection } from './connection';
import { createRoomDataAbstraction } from './data';
import type { MergeRequest } from './pending-requests';
import { PendingRequests } from './pending-requests';

const moduleLogger = mainLogger.sub('room.ts');

// An empty room keeps its database connections this long, for someone coming back
const IDLE_DATABASE_MS = 30 * 1000;

/**
 * One page: every browser editing it is connected here, so an update reaches
 * the others by a plain loop. A page is only ever in
 * one Durable Object, which Cloudflare guarantees by name.
 */
export class CollabRoom extends DurableObject {
  private _pageId = '';

  readonly dataAbstraction = createRoomDataAbstraction();

  readonly awareness = new AwarenessStore();

  private readonly _connections = new Set<CollabConnection>();
  private readonly _pendingRequests = new PendingRequests<MergeRequest>();

  private _knex?: Knex;
  private _locker?: Locker;
  private _idleTimer?: ReturnType<typeof setTimeout>;

  /**
   * Runs `fn` with this room's database connections. They are opened on
   * demand, and never shared with another room: Workers don't allow it.
   */
  run<T>(fn: () => T) {
    return withKnex(this._open().knex, fn);
  }

  private _open() {
    clearTimeout(this._idleTimer);

    this._knex ??= createWorkerKnex({
      hyperdrive: this.env.HYPERDRIVE?.connectionString,
    });
    this._locker ??= new PostgresLocker(knexRunner(this._knex));

    return { knex: this._knex, locker: this._locker };
  }

  locker() {
    return this._open().locker;
  }

  async fetch(request: Request) {
    if (request.headers.get('upgrade') !== 'websocket') {
      return new Response('Expected a WebSocket.', { status: 426 });
    }

    // Set by the Worker in front, after it verified the session cookie
    const pageId = request.headers.get('x-collab-page-id');

    if (pageId == null) {
      return new Response('Missing page.', { status: 400 });
    }

    this._pageId = pageId;
    const sessionId = request.headers.get('x-collab-session-id') ?? undefined;

    const { 0: client, 1: server } = new WebSocketPair();

    server.accept();

    // Failures are logged inside, and close the connection
    const takesParts = new URL(request.url).searchParams.get('parts') === '1';

    void new CollabConnection(this, server, pageId, sessionId, takesParts)
      .setup()
      .catch(() => undefined);

    return new Response(null, { status: 101, webSocket: client });
  }

  addConnection(connection: CollabConnection) {
    this._connections.add(connection);

    moduleLogger.info(
      `[page:${this._pageId}] ${this._connections.size} connection(s)`,
    );
  }

  removeConnection(connection: CollabConnection) {
    this._connections.delete(connection);

    if (this._connections.size === 0) {
      clearTimeout(this._idleTimer);

      this._idleTimer = setTimeout(() => {
        if (this._connections.size === 0) {
          void this._knex?.destroy();

          this._knex = undefined;
          this._locker = undefined;
        }
      }, IDLE_DATABASE_MS);
    }
  }

  broadcastExcept(message: Uint8Array, exception: CollabConnection) {
    for (const connection of this._connections) {
      if (connection !== exception) {
        // Not waited for: the sender's update is stored and acknowledged anyway
        void connection.deliver(message);
      }
    }
  }

  addPendingRequest(requestId: string, request: MergeRequest) {
    this._pendingRequests.add(requestId, request);
  }

  /** What was asked: once per request, and only before it expires */
  takePendingRequest(requestId: string) {
    return this._pendingRequests.take(requestId);
  }
}
