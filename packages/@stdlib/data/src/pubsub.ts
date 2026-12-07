import type { Cluster, Redis } from 'ioredis';

export type PubSubListener = (channel: Buffer, message: Buffer) => void;

/**
 * The slice of messaging the servers use: publish a binary message on a named
 * channel, and receive the messages of the channels you subscribed to. A
 * message may also reach the process that sent it. Delivery is best effort:
 * nothing is kept for subscribers that were not listening.
 *
 * It has the shape of an ioredis subscriber, so both can be used the same way.
 */
export interface PubSub {
  publish(channel: string, message: Uint8Array): Promise<unknown>;

  subscribe(...channels: string[]): Promise<unknown>;
  unsubscribe(...channels: string[]): Promise<unknown>;

  on(event: 'messageBuffer', listener: PubSubListener): unknown;
  off(event: 'messageBuffer', listener: PubSubListener): unknown;
}

export class RedisPubSub implements PubSub {
  constructor(
    private readonly publisher: Redis | Cluster,
    private readonly subscriber: Redis | Cluster,
  ) {}

  publish(channel: string, message: Uint8Array) {
    return this.publisher.publish(channel, Buffer.from(message));
  }

  subscribe(...channels: string[]) {
    return this.subscriber.subscribe(...channels);
  }
  unsubscribe(...channels: string[]) {
    return this.subscriber.unsubscribe(...channels);
  }

  on(event: 'messageBuffer', listener: PubSubListener) {
    return this.subscriber.on(event, listener);
  }
  off(event: 'messageBuffer', listener: PubSubListener) {
    return this.subscriber.off(event, listener);
  }
}

/** The part of a `pg` client that listening needs. */
export interface ListenClient {
  connect(): Promise<unknown>;
  query(sql: string): Promise<unknown>;
  end(): Promise<unknown>;
  on(
    event: 'notification',
    listener: (msg: { payload?: string }) => void,
  ): unknown;
  on(event: 'error' | 'end', listener: (error?: Error) => void): unknown;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- values of any shape, stored and read by name
export type SqlRunner = (sql: string, params: unknown[]) => Promise<any[]>;

const PG_CHANNEL = 'deepnotes_pubsub';

// NOTIFY payloads are limited to 8000 bytes. Longer messages wait in a table
// and the notification carries only their id.
const MAX_INLINE_BYTES = 4500; // before base64 and JSON

const RECONNECT_DELAY_MS = 1000;

// Set once the table exists. A plain flag, not a promise, because a Worker
// can't share a pending operation between requests.
let tableCreated = false;

// Two processes creating the table at once can collide inside Postgres
const isCreationRace = (error: unknown) => {
  const { code } = (error ?? {}) as { code?: unknown };

  return code === '23505' || code === '42P07';
};

/**
 * Messaging over Postgres LISTEN/NOTIFY, for hosts without Redis.
 *
 * - Sending is a plain statement, so it works through connection poolers.
 * - Receiving needs one long-lived connection of its own per process, and it
 *   must be a **direct** one: transaction poolers (PgBouncer in transaction
 *   mode, Neon's pooled host, Supabase's port 6543) drop LISTEN.
 * - Everything goes through one Postgres channel; each process keeps only the
 *   messages of the channels it subscribed to. Every process is woken for
 *   every message, which is fine at small scale and wasteful at large scale.
 * - If the connection drops, messages sent meanwhile are lost, as with Redis.
 */
export class PostgresPubSub implements PubSub {
  private readonly channels = new Set<string>();
  private readonly listeners = new Set<PubSubListener>();

  private client?: ListenClient;
  private started?: Promise<void>;
  private closed = false;
  private tableReady?: Promise<void>;

  constructor(
    private readonly run: SqlRunner,
    private readonly createClient: () => ListenClient,
  ) {}

  private ensureTable() {
    if (tableCreated) {
      return Promise.resolve();
    }

    return (this.tableReady ??= this.run(
      `CREATE UNLOGGED TABLE IF NOT EXISTS pubsub_messages (
         id bigserial PRIMARY KEY,
         channel text NOT NULL,
         data bytea NOT NULL,
         created_at timestamptz NOT NULL DEFAULT now()
       )`,
      [],
    )
      .then(() => undefined)
      .catch((error) => {
        if (isCreationRace(error)) {
          return;
        }

        this.tableReady = undefined;
        throw error;
      })
      .then(() => {
        tableCreated = true;
      }));
  }

  /** Starts listening, the first time something needs to be received. */
  private start(): Promise<void> {
    return (this.started ??= this.connect().catch((error) => {
      this.started = undefined;
      throw error;
    }));
  }

  private async connect() {
    const client = this.createClient();
    this.client = client;

    client.on('notification', (msg) => {
      if (msg.payload != null) {
        void this.receive(msg.payload).catch(() => undefined);
      }
    });

    const reconnect = () => {
      if (this.closed || this.client !== client) {
        return;
      }

      this.client = undefined;
      this.started = undefined;

      void client.end().catch(() => undefined);

      setTimeout(() => {
        void this.start().catch(reconnect);
      }, RECONNECT_DELAY_MS).unref();
    };

    client.on('error', reconnect);
    client.on('end', reconnect);

    await client.connect();
    await client.query(`LISTEN ${PG_CHANNEL}`);
  }

  private async receive(payload: string) {
    const {
      c: channel,
      d: inline,
      r: ref,
    } = JSON.parse(payload) as {
      c: string;
      d?: string;
      r?: string;
    };

    if (!this.channels.has(channel)) {
      return;
    }

    let data: Buffer;

    if (inline != null) {
      data = Buffer.from(inline, 'base64');
    } else {
      const rows = await this.run(
        'SELECT data FROM pubsub_messages WHERE id = $1',
        [ref],
      );

      if (rows.length === 0) {
        return;
      }

      data = Buffer.from(rows[0].data);
    }

    const channelBuffer = Buffer.from(channel);

    for (const listener of [...this.listeners]) {
      listener(channelBuffer, data);
    }
  }

  async publish(channel: string, message: Uint8Array) {
    let payload: string;

    if (message.length <= MAX_INLINE_BYTES && channel.length <= 1000) {
      payload = JSON.stringify({
        c: channel,
        d: Buffer.from(message).toString('base64'),
      });
    } else {
      await this.ensureTable();

      const rows = await this.run(
        'INSERT INTO pubsub_messages (channel, data) VALUES ($1, $2) RETURNING id',
        [channel, Buffer.from(message)],
      );

      payload = JSON.stringify({ c: channel, r: String(rows[0].id) });

      // Only needed for a moment, so tidy up now and then
      if (Math.random() < 0.05) {
        this.run(
          `DELETE FROM pubsub_messages WHERE created_at < now() - interval '1 minute'`,
          [],
        ).catch(() => undefined);
      }
    }

    await this.run('SELECT pg_notify($1, $2)', [PG_CHANNEL, payload]);
  }

  async subscribe(...channels: string[]) {
    for (const channel of channels) {
      this.channels.add(channel);
    }

    await this.start();
  }

  async unsubscribe(...channels: string[]) {
    for (const channel of channels) {
      this.channels.delete(channel);
    }
  }

  on(_event: 'messageBuffer', listener: PubSubListener) {
    this.listeners.add(listener);

    return this;
  }
  off(_event: 'messageBuffer', listener: PubSubListener) {
    this.listeners.delete(listener);

    return this;
  }

  async close() {
    this.closed = true;

    await this.client?.end();
  }
}
