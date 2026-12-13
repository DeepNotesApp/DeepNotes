/* eslint-disable @typescript-eslint/no-explicit-any -- values of any shape, stored and read by name */
import type { DataKey } from '@deeplib/data';
import { dataHashes, parseDataKey, userMayGet } from '@deeplib/data';
import {
  RealtimeClientMessageType,
  RealtimeCommandType,
  RealtimeServerMessageType,
} from '@deeplib/misc';
import { TokenBucket } from '@deeplib/workers/token-bucket';
import type {
  DataHash,
  DataUpdateListener,
  UpdateSubscription,
} from '@stdlib/data';
import { getFullKey } from '@stdlib/misc';
import {
  allAsyncProps,
  objectifyPromiseResults,
  Resolvable,
} from '@stdlib/misc';
import { mainLogger } from '@stdlib/misc';
import * as decoding from 'lib0/decoding';
import * as encoding from 'lib0/encoding';
import { debounce } from 'lodash';
import { pack, unpack } from 'msgpackr';

import type { RealtimeHub } from './hub';
import { allowEmailLookup } from './lookup-limit';
import { isSettableValueSizeAllowed } from './value-size';

const moduleLogger = mainLogger.sub('connection.ts');

// Far above what the app does with a page full of notes: they stop a connection
// that only floods the database, or makes the hub remember without end
const MAX_SUBSCRIPTIONS = 50_000;
const MAX_COMMAND_BURST = 200_000;
const COMMANDS_PER_SECOND = 500;

// WebSocket close codes
const NORMAL_CLOSURE = 1000;
const INTERNAL_ERROR = 1011;

interface RealtimeCommand {
  id: number;
  type: number;

  /** As the client sent it: not checked yet. */
  args: unknown;
}

/** The values to read from or write to one hash, gathered into one query. */
interface HashBatch<Value> {
  prefix: DataKey[0];
  suffix: string;
  values: Record<string, Value>;
}
/**
 * One browser connected to the hub. This is the protocol of the Node realtime
 * server (`sockets.ts`, since removed: see git history), on a Cloudflare
 * WebSocket. The message formats must stay exactly the same: installed clients
 * speak them.
 */
export class RealtimeConnection {
  readonly sessionId?: string;

  private _setupPromise?: Resolvable; // Necessary to delay message handling

  private _closed = false;

  private readonly _commands = new TokenBucket(
    MAX_COMMAND_BURST,
    COMMANDS_PER_SECOND,
  );

  userId?: string;

  private readonly _listeners = new Map<string, UpdateSubscription>();
  private _unsubscribeNotifications?: () => void;

  private _hGetBuffer: [...DataKey, Resolvable<any>][] = [];
  private _hSetBuffer: [...DataKey, any, Resolvable<void>][] = [];
  private readonly _dataNotificationBuffer: [string, string, string, any][] =
    [];

  constructor(
    private readonly _hub: RealtimeHub,
    readonly socket: WebSocket,
    sessionId: string | undefined,
  ) {
    this.sessionId = sessionId;

    socket.addEventListener('message', (event) => {
      // Everything the connection does happens with the hub's database
      void this._hub
        .run(async () => {
          await this._setupPromise;

          if (typeof event.data === 'string') {
            throw new Error('Unknown message type');
          }

          await this._handleMessage(event.data as ArrayBuffer);
        })
        .catch((error) => {
          moduleLogger.error('Message handling error: %o', error);
        });
    });

    socket.addEventListener('close', () => this.destroySocket());
    socket.addEventListener('error', () => this.destroySocket());
  }

  private get _dataAbstraction() {
    return this._hub.services().dataAbstraction;
  }
  private get _pubsub() {
    return this._hub.services().pubsub;
  }

  /**
   * For what cannot be answered right (the database is away, say): a browser
   * that connects anew asks again, where an empty answer would be believed
   */
  private _fail = (error: unknown) => {
    moduleLogger.error('Connection error: %o', error);

    this.destroySocket(INTERNAL_ERROR);
  };

  /** A closed socket throws when written to */
  private _send(bytes: Uint8Array) {
    if (this._closed) {
      return;
    }

    try {
      this.socket.send(bytes);
    } catch (error) {
      moduleLogger.error('Send error: %o', error);
    }
  }

  private async _checkSessionInvalidated() {
    if (this.sessionId != null) {
      const sessionInvalidated = await this._dataAbstraction.hget(
        'session',
        this.sessionId,
        'invalidated',
      );

      if (sessionInvalidated) {
        this.destroySocket();

        return true;
      }
    }

    return false;
  }

  async setup() {
    if (this._setupPromise != null) {
      return await this._setupPromise;
    }

    this._setupPromise = new Resolvable();

    try {
      await this._authenticate();
    } catch (error) {
      this.destroySocket(INTERNAL_ERROR);
      throw error;
    }

    this._setupPromise.resolve();
  }

  private async _authenticate() {
    if (this.sessionId == null) {
      return;
    }

    let sessionInvalidated;

    [this.userId, sessionInvalidated] = await Promise.all([
      this._dataAbstraction.hget('session', this.sessionId, 'user-id'),

      this._checkSessionInvalidated(),
    ]);

    if (this.userId == null || sessionInvalidated) {
      throw new Error('Invalid session.');
    }

    const unsubscribe = await this._pubsub.subscribe(
      `user-notification:${this.userId}`,
      (message) => this._handleUserNotification(message).catch(this._fail),
    );

    // It may have closed while we waited
    if (this._closed) {
      unsubscribe();
    } else {
      this._unsubscribeNotifications = unsubscribe;
    }
  }

  private async _handleUserNotification(message: Buffer) {
    if (await this._checkSessionInvalidated()) {
      return;
    }

    const encoder = encoding.createEncoder();

    encoding.writeVarUint(encoder, RealtimeServerMessageType.USER_NOTIFICATION);

    encoding.writeVarUint8Array(encoder, message);

    this._send(encoding.toUint8Array(encoder));
  }

  private async _handleMessage(message: ArrayBuffer) {
    if (await this._checkSessionInvalidated()) {
      return;
    }

    const decoder = decoding.createDecoder(new Uint8Array(message));

    const messageType = decoding.readVarUint(decoder);

    switch (messageType) {
      case RealtimeClientMessageType.REQUEST:
        await this._handleRequest(decoder);
        break;
      default:
        throw new Error('Unknown message type');
    }
  }
  private async _handleRequest(decoder: decoding.Decoder) {
    // Gather commands

    const firstCommandId = decoding.readVarUint(decoder);

    const commandCount = decoding.readVarUint(decoder);

    if (!this._commands.take(commandCount)) {
      moduleLogger.warn('Too many commands from one connection');
      this.destroySocket(INTERNAL_ERROR);

      return;
    }

    let commands: RealtimeCommand[] = [];

    for (let i = 0; i < commandCount; i++) {
      const commandType = decoding.readVarUint(decoder);
      const commandArgs = unpack(decoding.readVarUint8Array(decoder));

      commands.push({
        id: firstCommandId + i,
        type: commandType,
        args: commandArgs,
      });
    }

    // Execute commands and gather results

    const promises: PromiseLike<any>[] = [];

    for (const command of commands) {
      promises.push(this._handleCommand(command));
    }

    const results = await Promise.allSettled(promises);

    for (const [index, result] of results.entries()) {
      if (result.status === 'rejected') {
        // A failed write is answered as such below: report it, and carry on
        if (commands[index].type === RealtimeCommandType.HSET) {
          moduleLogger.error('Failed to write: %o', result.reason);
        } else {
          this._fail(result.reason);
          return;
        }
      }
    }

    if (this._dataNotificationBuffer.length > 0) {
      this._flushDataNotificationBuffer();
    }

    // Encode and send response: the value of each read, and whether each write
    // was made

    commands = commands.filter(
      (command) =>
        command.type === RealtimeCommandType.HGET ||
        command.type === RealtimeCommandType.HSET,
    );

    if (commands.length === 0) {
      return;
    }

    const encoder = encoding.createEncoder();

    encoding.writeVarUint(encoder, RealtimeServerMessageType.RESPONSE);

    encoding.writeVarUint(encoder, commands.length);

    for (const command of commands) {
      const commandIndex = command.id - firstCommandId;

      encoding.writeVarUint(encoder, command.id);

      const result = results[commandIndex];

      const value = result.status === 'fulfilled' ? result.value : undefined;

      encoding.writeVarUint8Array(
        encoder,
        pack(
          command.type === RealtimeCommandType.HSET ? value === true : value,
        ),
      );
    }

    this._send(encoding.toUint8Array(encoder));
  }
  private async _handleCommand({ type, args }: RealtimeCommand) {
    if (!Array.isArray(args)) {
      return;
    }

    const key = parseDataKey(args[0], args[1], args[2]);

    // A key naming nothing real is answered like a value nobody may read: a
    // client waits for every subscription it makes
    if (key == null) {
      if (type === RealtimeCommandType.SUBSCRIBE) {
        this._dataNotificationBuffer.push([
          String(args[0]),
          String(args[1]),
          String(args[2]),
          undefined,
        ] as unknown as (typeof this._dataNotificationBuffer)[number]);
      }

      return;
    }

    switch (type) {
      case RealtimeCommandType.HGET:
        return await this._handleHGet(key);
      case RealtimeCommandType.HSET:
        return await this._handleHSet(key, args[3]);
      case RealtimeCommandType.SUBSCRIBE:
        return await this._handleSubscribe(key);
      case RealtimeCommandType.UNSUBSCRIBE:
        return await this._handleUnsubscribe(key);
      default:
        throw new Error('Unknown command type');
    }
  }

  /** Finding out who has an account must not be unlimited */
  private async _isLookupAllowed(prefix: string, field: string) {
    if (prefix !== 'email' || field !== 'user-id') {
      return true;
    }

    return (
      this.userId != null &&
      (await allowEmailLookup(this._hub.services().rateLimits, this.userId))
    );
  }

  private async _handleHGet(key: DataKey) {
    const [prefix, suffix, field] = key;

    // Check if user can access value

    if (
      !(await userMayGet((dataHashes[prefix] as DataHash).fields[field], {
        dataAbstraction: this._dataAbstraction,
        userId: this.userId,
        suffix,
      }))
    ) {
      return;
    }

    if (!(await this._isLookupAllowed(prefix, field))) {
      return;
    }

    const resolvable = new Resolvable<any>();

    this._hGetBuffer.push([...key, resolvable]);

    if (this._hGetBuffer.length === 1) {
      setTimeout(() => this._hub.run(() => this._flushHGetBuffer()));
    }

    return await resolvable;
  }
  private async _flushHGetBuffer() {
    if (this._hGetBuffer.length === 0) {
      return;
    }

    const hGetBuffer = this._hGetBuffer;
    this._hGetBuffer = [];

    // Reduce

    const batches = new Map<string, HashBatch<undefined>>();

    for (const [prefix, suffix, field] of hGetBuffer) {
      const hashKey = `${prefix}:${suffix}`;

      let batch = batches.get(hashKey);

      if (batch == null) {
        batch = { prefix, suffix, values: {} };
        batches.set(hashKey, batch);
      }

      batch.values[field] = undefined;
    }

    // Flush

    const objPromises: Record<string, Promise<Record<string, any>>> = {};

    for (const [hashKey, { prefix, suffix, values }] of batches) {
      const fields = Object.keys(values) as DataKey[2][];

      objPromises[hashKey] = objectifyPromiseResults(
        fields,
        this._dataAbstraction.hmget(prefix, suffix, fields),
      );
    }

    // Resolve

    let results: Record<string, Record<string, any>>;

    try {
      results = await allAsyncProps(objPromises);
    } catch (error) {
      for (const [, , , resolvable] of hGetBuffer) {
        resolvable.reject(error);
      }

      return;
    }

    for (const [prefix, suffix, field, resolvable] of hGetBuffer) {
      resolvable.resolve(results[`${prefix}:${suffix}`][field]);
    }
  }

  /** Returns whether the value was written */
  private async _handleHSet(key: DataKey, value: unknown): Promise<boolean> {
    const [prefix, suffix, field] = key;

    const fieldInfo = (dataHashes[prefix] as DataHash).fields[field];

    if (
      !(await fieldInfo?.userSettable?.({
        dataAbstraction: this._dataAbstraction,
        userId: this.userId,
        suffix,
      }))
    ) {
      return false;
    }

    const rightType =
      fieldInfo.valueType === 'boolean'
        ? typeof value === 'boolean'
        : value instanceof Uint8Array;

    if (!rightType || !isSettableValueSizeAllowed(value)) {
      moduleLogger.warn(
        `Refused a value for ${prefix}:${suffix}>${field}: wrong type or size`,
      );

      return false;
    }

    const resolvable = new Resolvable();

    this._hSetBuffer.push([...key, value, resolvable]);

    if (this._hSetBuffer.length === 1) {
      setTimeout(() => this._hub.run(() => this._flushHSetBuffer()));
    }

    await resolvable;

    return true;
  }
  private async _flushHSetBuffer() {
    if (this._hSetBuffer.length === 0) {
      return;
    }

    const hSetBuffer = this._hSetBuffer;
    this._hSetBuffer = [];

    // Reduce

    const batches = new Map<string, HashBatch<any>>();

    for (const [prefix, suffix, field, value] of hSetBuffer) {
      const hashKey = `${prefix}:${suffix}`;

      let batch = batches.get(hashKey);

      if (batch == null) {
        batch = { prefix, suffix, values: {} };
        batches.set(hashKey, batch);
      }

      batch.values[field] = value;
    }

    // Flush

    const promises: PromiseLike<any>[] = [];

    for (const { prefix, suffix, values } of batches.values()) {
      promises.push(
        this._dataAbstraction.hmset(prefix, suffix, values, {
          origin: this.socket,
        }),
      );
    }

    // Resolve

    try {
      await Promise.all(promises);
    } catch (error) {
      for (const [, , , , resolvable] of hSetBuffer) {
        resolvable.reject(error);
      }

      return;
    }

    for (const [, , , , resolvable] of hSetBuffer) {
      resolvable.resolve();
    }
  }

  private async _handleSubscribe(key: DataKey) {
    // Setup update listener

    const [prefix, suffix, field] = key;

    const fullKey = getFullKey(prefix, suffix, field);

    // Check if user can access value

    const fieldInfo = (dataHashes[prefix] as DataHash).fields[field];

    // Subscribe to value

    // Set once a change was heard: what is read below may be older than it
    let changed = false;
    // The client waits until it is told something, if only that it may not know
    let answered = false;

    if (
      !this._closed &&
      fieldInfo?.notifyUpdates &&
      !this._listeners.has(fullKey)
    ) {
      if (this._listeners.size >= MAX_SUBSCRIPTIONS) {
        moduleLogger.warn('Too many subscriptions from one connection');
        this.destroySocket(INTERNAL_ERROR);

        return;
      }

      // One change at a time, so that none overtakes the one before it
      let delivered = Promise.resolve();

      const updateListener: DataUpdateListener = ({
        value: newValue,
        origin,
      }) => {
        if (this.socket === origin) {
          return;
        }

        changed = true;

        delivered = delivered
          .then(async () => {
            let value = newValue;

            if (await this._checkSessionInvalidated()) {
              return;
            }

            if (
              !(await fieldInfo?.userGettable?.({
                dataAbstraction: this._dataAbstraction,
                userId: this.userId,
                suffix,
              }))
            ) {
              if (answered) {
                return;
              }

              value = undefined;
            }

            answered = true;
            this._dataNotificationBuffer.push([prefix, suffix, field, value]);

            this._flushDataNotificationBuffer();
          })
          .catch(this._fail);
      };

      const subscription = this._dataAbstraction.addUpdateListener(
        prefix,
        suffix,
        field,
        updateListener,
      );

      // Remembered before waiting: closing or asking twice must find it
      this._listeners.set(fullKey, subscription);

      await subscription.ready;
    }

    if (
      (await fieldInfo?.userGettable?.({
        dataAbstraction: this._dataAbstraction,
        userId: this.userId,
        suffix,
      })) &&
      (await this._isLookupAllowed(prefix, field))
    ) {
      const value = await this._dataAbstraction.hget(prefix, suffix, field);

      if (!changed) {
        answered = true;
        this._dataNotificationBuffer.push([prefix, suffix, field, value]);
      }
    } else {
      this._dataNotificationBuffer.push([prefix, suffix, field, undefined]);
    }
  }
  private async _handleUnsubscribe(key: DataKey) {
    const [prefix, suffix, field] = key;

    const fullKey = getFullKey(prefix, suffix, field);

    this._listeners.get(fullKey)?.remove();
    this._listeners.delete(fullKey);
  }

  _flushDataNotificationBuffer = debounce(() => {
    if (this._dataNotificationBuffer.length === 0) {
      return;
    }

    const encoder = encoding.createEncoder();

    encoding.writeVarUint(encoder, RealtimeServerMessageType.DATA_NOTIFICATION);

    encoding.writeVarUint(encoder, this._dataNotificationBuffer.length);

    for (const [prefix, suffix, field, value] of this._dataNotificationBuffer) {
      encoding.writeVarString(encoder, prefix);
      encoding.writeVarString(encoder, String(suffix));
      encoding.writeVarString(encoder, field);
      encoding.writeVarUint8Array(encoder, pack(value));
    }

    this._dataNotificationBuffer.length = 0;

    this._send(encoding.toUint8Array(encoder));
  });

  destroySocket(code = NORMAL_CLOSURE) {
    if (this._closed) {
      return;
    }

    this._closed = true;

    try {
      this.socket.close(code);
    } catch {
      // Already closed
    }

    this._unsubscribeNotifications?.();

    for (const subscription of this._listeners.values()) {
      subscription.remove();
    }

    this._listeners.clear();

    this._hub.removeConnection(this);
  }
}
