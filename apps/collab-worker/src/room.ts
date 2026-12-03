import { createWorkerKnex, withKnex } from '@deeplib/workers/knex';
import { mainLogger } from '@stdlib/misc';
import type { Locker } from '@stdlib/redlock';
import { knexRunner, PostgresLocker } from '@stdlib/redlock';
import { DurableObject } from 'cloudflare:workers';
import type { Knex } from 'knex';

import { AwarenessStore } from './awareness';
import { CollabConnection } from './connection';

const moduleLogger = mainLogger.sub('room.ts');

// An empty room keeps its database connections this long, for someone coming back
const IDLE_DATABASE_MS = 30 * 1000;

// A client has this long to answer a request for merged updates
const PENDING_REQUEST_TTL_MS = 30 * 1000;

/**
 * One page: every browser editing it is connected here, so an update reaches
 * the others by a plain loop, with no Redis in between. A page is only ever in
 * one Durable Object, which Cloudflare guarantees by name.
 */
export class CollabRoom extends DurableObject {
  pageId!: string;

  readonly awareness = new AwarenessStore();

  private readonly _connections = new Set<CollabConnection>();
  private readonly _pendingRequests = new Map<string, number>();

  private _knex?: Knex;
  private _locker?: Locker;
  private _idleTimer?: ReturnType<typeof setTimeout>;

  /**
   * Runs `fn` with this room's database connections. They are opened on
   * demand, and never shared with another room: Workers don't allow it.
   */
  run<T>(fn: () => T) {
    clearTimeout(this._idleTimer);

    this._knex ??= createWorkerKnex({
      hyperdrive: this.env.HYPERDRIVE?.connectionString,
    });
    this._locker ??= new PostgresLocker(knexRunner(this._knex));

    return withKnex(this._knex, fn);
  }

  locker() {
    return this._locker!;
  }

  async fetch(request: Request) {
    if (request.headers.get('upgrade') !== 'websocket') {
      return new Response('Expected a WebSocket.', { status: 426 });
    }

    // Set by the Worker in front, after it verified the session cookie
    this.pageId = request.headers.get('x-collab-page-id')!;
    const sessionId = request.headers.get('x-collab-session-id') ?? undefined;

    const { 0: client, 1: server } = new WebSocketPair();

    server.accept();

    // Failures are logged inside, and close the connection
    void new CollabConnection(this, server, sessionId)
      .setup()
      .catch(() => undefined);

    return new Response(null, { status: 101, webSocket: client });
  }

  addConnection(connection: CollabConnection) {
    this._connections.add(connection);

    moduleLogger.info(
      `[page:${this.pageId}] ${this._connections.size} connection(s)`,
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
        connection.send(message);
      }
    }
  }

  addPendingRequest(requestId: string) {
    const now = Date.now();

    for (const [id, expiresAt] of this._pendingRequests) {
      if (expiresAt <= now) {
        this._pendingRequests.delete(id);
      }
    }

    this._pendingRequests.set(requestId, now + PENDING_REQUEST_TTL_MS);
  }

  /** True once per request, and only before it expires */
  takePendingRequest(requestId: string) {
    const expiresAt = this._pendingRequests.get(requestId);

    this._pendingRequests.delete(requestId);

    return expiresAt != null && expiresAt > Date.now();
  }
}
