import { createPubSub, dataHashes, knexSqlRunner } from '@deeplib/data';
import { createRateLimitStore } from '@deeplib/data';
import { createRedisInstance } from '@deeplib/data';
import { createWorkerKnex, withKnex } from '@deeplib/workers/knex';
import { startSodium } from '@deeplib/workers/sodium';
import type { PubSub, PubSubListener } from '@stdlib/data';
import { DataAbstraction } from '@stdlib/data';
import { mainLogger } from '@stdlib/misc';
import { DurableObject } from 'cloudflare:workers';
import type { Knex } from 'knex';
import sodium from 'libsodium-wrappers-sumo';

import { RealtimeConnection } from './connection';

const moduleLogger = mainLogger.sub('hub.ts');

// An empty hub keeps its database connections this long, for someone coming back
const IDLE_DATABASE_MS = 30 * 1000;

interface Services {
  knex: Knex;
  pubsub: PubSub & { close?: () => Promise<unknown> };
  dataAbstraction: DataAbstraction<typeof dataHashes>;
  rateLimits: ReturnType<typeof createRateLimitStore>;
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
    // below can't (poolers drop it) and uses POSTGRES_* directly
    const knex = createWorkerKnex({
      hyperdrive: this.env.HYPERDRIVE?.connectionString,
    });
    const sql = knexSqlRunner(knex as any);

    const basePubSub = createPubSub({
      publisher: () => {
        throw new Error('Redis is not available in a Worker');
      },
      subscriber: () => {
        throw new Error('Redis is not available in a Worker');
      },
      sql,
    }) as unknown as Services['pubsub'];

    // The messages arrive from the LISTEN connection, outside of any request:
    // whoever listens gets this hub's database back
    const wrapped = new Map<PubSubListener, PubSubListener>();

    const pubsub: Services['pubsub'] = {
      publish: (channel, message) => basePubSub.publish(channel, message),
      subscribe: (...channels) => basePubSub.subscribe(...channels),
      unsubscribe: (...channels) => basePubSub.unsubscribe(...channels),
      on: (event, listener) => {
        const inHub: PubSubListener = (channel, message) =>
          withKnex(knex, () => listener(channel, message));

        wrapped.set(listener, inHub);

        return basePubSub.on(event, inHub);
      },
      off: (event, listener) => {
        const inHub = wrapped.get(listener);

        wrapped.delete(listener);

        return inHub != null ? basePubSub.off(event, inHub) : undefined;
      },
      close: () => basePubSub.close?.() ?? Promise.resolve(),
    };

    // Never connects: every Redis-backed feature is switched off in wrangler.jsonc
    const redis = createRedisInstance();

    const dataAbstraction = withKnex(
      knex,
      () => new DataAbstraction(dataHashes, redis, pubsub),
    );

    this._services = {
      knex,
      pubsub,
      dataAbstraction,
      rateLimits: createRateLimitStore({ redis: () => redis, sql }),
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

        void Promise.resolve(pubsub.close?.())
          .catch(() => undefined)
          .then(() => knex.destroy());
      }, IDLE_DATABASE_MS);
    }
  }
}
