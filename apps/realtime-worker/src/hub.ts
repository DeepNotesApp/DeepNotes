import type { RateLimitStore } from '@deeplib/data';
import {
  createPubSub,
  dataHashes,
  PostgresRateLimitStore,
} from '@deeplib/data';
import { createWorkerKnex, withKnex } from '@deeplib/workers/knex';
import { startSodium } from '@deeplib/workers/sodium';
import type { PubSub } from '@stdlib/data';
import { DataAbstraction } from '@stdlib/data';
import { knexRunner } from '@stdlib/db';
import { mainLogger } from '@stdlib/misc';
import { DurableObject } from 'cloudflare:workers';
import type { Knex } from 'knex';
import sodium from 'libsodium-wrappers-sumo';

import { RealtimeConnection } from './connection';

const moduleLogger = mainLogger.sub('hub.ts');

// An empty hub keeps its database connections this long, for someone coming back
const IDLE_DATABASE_MS = 30 * 1000;

// WebSocket close code: try again
const SERVICE_RESTART = 1012;

interface Services {
  knex: Knex;
  pubsub: PubSub;
  dataAbstraction: DataAbstraction<typeof dataHashes>;
  rateLimits: RateLimitStore;
}

/**
 * Many browsers connected to one Durable Object, which holds the one LISTEN
 * connection that tells it what other servers changed. This is the realtime
 * server of the Node version, with the database connections of this object
 * instead of the process: Workers don't let one object use another's.
 */
export class RealtimeHub extends DurableObject {
  private readonly _connections = new Set<RealtimeConnection>();

  private _services?: Services;
  private _idleTimer?: ReturnType<typeof setTimeout>;

  /** Runs `fn` with this hub's database connections */
  run<T>(fn: () => T) {
    return withKnex(this.services().knex, fn);
  }

  services(): Services {
    clearTimeout(this._idleTimer);

    if (this._services != null) {
      return this._services;
    }

    // Queries go through Hyperdrive when there is one; the LISTEN connection
    // can't (poolers drop it) and uses POSTGRES_* directly
    const knex = createWorkerKnex({
      hyperdrive: this.env.HYPERDRIVE?.connectionString,
    });
    const sql = knexRunner(knex);

    // Messages arrive from the LISTEN connection, outside of any request:
    // whoever listens gets this hub's database back
    const pubsub = createPubSub(sql, {
      deliver: (fn) => withKnex(knex, fn),
    });

    // Whatever changed while this hub was not listening is unknown to it. A
    // browser that connects anew asks for everything again, so have them all do
    pubsub.onGap(() => {
      for (const connection of [...this._connections]) {
        connection.destroySocket(SERVICE_RESTART);
      }
    });

    this._services = {
      knex,
      pubsub,
      dataAbstraction: new DataAbstraction(dataHashes, pubsub),
      rateLimits: new PostgresRateLimitStore(sql),
    };

    return this._services;
  }

  async fetch(request: Request) {
    if (request.headers.get('upgrade') !== 'websocket') {
      return new Response('Expected a WebSocket.', { status: 426 });
    }

    // The encryption library may only start inside a request
    startSodium();
    await sodium.ready;

    // Set by the Worker in front, after it verified the session cookie
    const sessionId = request.headers.get('x-realtime-session-id') ?? undefined;

    const { 0: client, 1: server } = new WebSocketPair();

    server.accept();

    const connection = new RealtimeConnection(this, server, sessionId);

    this._connections.add(connection);

    // Failures are logged inside, and close the connection
    void this.run(() => connection.setup()).catch(() => undefined);

    moduleLogger.info(`${this._connections.size} connection(s)`);

    return new Response(null, { status: 101, webSocket: client });
  }

  removeConnection(connection: RealtimeConnection) {
    this._connections.delete(connection);

    if (this._connections.size === 0) {
      clearTimeout(this._idleTimer);

      this._idleTimer = setTimeout(() => {
        if (this._connections.size > 0 || this._services == null) {
          return;
        }

        const { knex, pubsub } = this._services;

        this._services = undefined;

        void pubsub
          .close()
          .catch(() => undefined)
          .then(() => knex.destroy());
      }, IDLE_DATABASE_MS);
    }
  }
}
