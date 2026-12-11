import type { SqlRunner } from '@stdlib/db';
import { mainLogger } from '@stdlib/misc';

const moduleLogger = mainLogger.sub('pubsub.ts');

export type PubSubListener = (message: Buffer) => unknown;

/**
 * The slice of messaging the servers use: publish a binary message on a named
 * channel, and receive the messages of the channels you subscribed to. A
 * message may also reach the process that sent it. Delivery is best effort:
 * nothing is kept for subscribers that were not listening.
 */
export interface PubSub {
  publish(channel: string, message: Uint8Array): Promise<void>;

  /**
   * Resolves once messages are being received. Each subscription is its own:
   * ending one never silences another to the same channel.
   */
  subscribe(channel: string, listener: PubSubListener): Promise<() => void>;

  /**
   * `listener` runs each time receiving resumes after a break, in which
   * messages were lost. Returns the function that removes it.
   */
  onGap(listener: () => unknown): () => void;

  close(): Promise<void>;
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

export interface PostgresPubSubOptions {
  /** Every listener runs through this, to give it its connections. */
  deliver?: (fn: () => void) => void;
}

const PG_CHANNEL = 'deepnotes_pubsub';

// NOTIFY payloads are limited to 8000 bytes. Longer messages wait in a table
// and the notification carries only their id.
const MAX_INLINE_BYTES = 4500; // before base64 and JSON

const RECONNECT_DELAY_MS = 1000;

// A connection can die without a word (a dropped network, a suspended host):
// it is asked now and then whether it is still there
const HEARTBEAT_MS = 20_000;
const REPLY_TIMEOUT_MS = 10_000;

// Timers are objects in Node and numbers in some Workers runtimes
const unref = (timer: unknown) => (timer as { unref?: () => void }).unref?.();

async function within<T>(milliseconds: number, promise: Promise<T>) {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      promise,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(
          () => reject(new Error('The database did not answer.')),
          milliseconds,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Messaging over Postgres LISTEN/NOTIFY.
 *
 * - Sending is a plain statement, so it works through connection poolers.
 * - Receiving needs one long-lived connection of its own per process, and it
 *   must be a **direct** one: transaction poolers (PgBouncer in transaction
 *   mode, Neon's pooled host, Supabase's port 6543) drop LISTEN.
 * - Everything goes through one Postgres channel; each process keeps only the
 *   messages of the channels it subscribed to. Every process is woken for
 *   every message, which is fine at small scale and wasteful at large scale.
 * - Messages sent while the connection is down are lost: see `onGap`.
 */
export class PostgresPubSub implements PubSub {
  private readonly channels = new Map<string, Set<PubSubListener>>();
  private readonly gapListeners = new Set<() => unknown>();

  private client?: ListenClient;
  private started?: Promise<void>;
  private reconnectTimer?: ReturnType<typeof setTimeout>;
  private heartbeat?: ReturnType<typeof setInterval>;
  private lost = false;
  private closed = false;

  // Messages are handled in the order they arrive, though some need a query
  private received: Promise<void> = Promise.resolve();

  constructor(
    private readonly run: SqlRunner,
    private readonly createClient: () => ListenClient,
    private readonly options: PostgresPubSubOptions = {},
  ) {}

  /** Starts listening, the first time something needs to be received. */
  private start(): Promise<void> {
    return (this.started ??= this.connect().catch((error) => {
      this.started = undefined;
      throw error;
    }));
  }

  private async connect() {
    const client = this.createClient();

    const onLoss = () => this.handleLoss(client);

    client.on('notification', ({ payload }) => {
      if (payload != null) {
        this.received = this.received
          .then(() => this.receive(payload))
          .catch((error) => {
            moduleLogger.error('Failed to receive a message: %o', error);
          });
      }
    });
    client.on('error', onLoss);
    client.on('end', onLoss);

    try {
      await within(REPLY_TIMEOUT_MS, client.connect());
      await within(REPLY_TIMEOUT_MS, client.query(`LISTEN ${PG_CHANNEL}`));
    } catch (error) {
      void client.end().catch(() => undefined);
      throw error;
    }

    if (this.closed) {
      void client.end().catch(() => undefined);
      return;
    }

    this.client = client;

    this.heartbeat = setInterval(() => {
      void within(REPLY_TIMEOUT_MS, client.query('SELECT 1')).catch(onLoss);
    }, HEARTBEAT_MS);
    unref(this.heartbeat);

    if (this.lost) {
      this.lost = false;

      for (const listener of [...this.gapListeners]) {
        this.dispatch(listener);
      }
    }
  }

  private handleLoss(client: ListenClient) {
    if (this.closed || this.client !== client) {
      return;
    }

    moduleLogger.error('Lost the listening connection.');

    clearInterval(this.heartbeat);

    this.client = undefined;
    this.started = undefined;
    this.lost = true;

    void client.end().catch(() => undefined);

    this.reconnectLater();
  }

  private reconnectLater() {
    clearTimeout(this.reconnectTimer);

    this.reconnectTimer = setTimeout(() => {
      if (!this.closed) {
        void this.start().catch(() => this.reconnectLater());
      }
    }, RECONNECT_DELAY_MS);
    unref(this.reconnectTimer);
  }

  /** One listener failing must not keep the message from the others */
  private dispatch(listener: () => unknown) {
    const run = () => {
      const report = (error: unknown) =>
        moduleLogger.error('A listener failed: %o', error);

      try {
        void Promise.resolve(listener()).catch(report);
      } catch (error) {
        report(error);
      }
    };

    if (this.options.deliver != null) {
      this.options.deliver(run);
    } else {
      run();
    }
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

    for (const listener of [...(this.channels.get(channel) ?? [])]) {
      this.dispatch(() => listener(data));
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
      const rows = await this.run(
        'INSERT INTO pubsub_messages (channel, data) VALUES ($1, $2) RETURNING id',
        [channel, Buffer.from(message)],
      );

      payload = JSON.stringify({ c: channel, r: String(rows[0].id) });
    }

    await this.run('SELECT pg_notify($1, $2)', [PG_CHANNEL, payload]);
  }

  async subscribe(channel: string, listener: PubSubListener) {
    // A function of its own, so the same listener can subscribe twice
    const subscription: PubSubListener = (message) => listener(message);

    let subscriptions = this.channels.get(channel);

    if (subscriptions == null) {
      subscriptions = new Set();
      this.channels.set(channel, subscriptions);
    }

    subscriptions.add(subscription);

    const unsubscribe = () => {
      const current = this.channels.get(channel);

      current?.delete(subscription);

      if (current?.size === 0) {
        this.channels.delete(channel);
      }
    };

    try {
      await this.start();
    } catch (error) {
      unsubscribe();
      throw error;
    }

    return unsubscribe;
  }

  onGap(listener: () => unknown) {
    this.gapListeners.add(listener);

    return () => {
      this.gapListeners.delete(listener);
    };
  }

  async close() {
    this.closed = true;

    clearTimeout(this.reconnectTimer);
    clearInterval(this.heartbeat);

    await this.client?.end();
  }
}
