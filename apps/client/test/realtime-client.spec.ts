import { RealtimeCommandType, RealtimeServerMessageType } from '@deeplib/misc';
import * as decoding from 'lib0/decoding';
import * as encoding from 'lib0/encoding';
import { pack, unpack } from 'msgpackr';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { provideRuntimePart } from '../src/core/app-runtime-state';
import { RealtimeClient } from '../src/core/realtime/client';

const sockets: FakeWebSocket[] = [];

class FakeWebSocket extends EventTarget {
  static readonly OPEN = 1;

  readyState = 0;

  /** The commands of each message sent. */
  readonly sent: { id: number; type: number; args: unknown[] }[][] = [];

  constructor() {
    super();
    sockets.push(this);
  }

  open() {
    this.readyState = 1;
    this.dispatchEvent(new Event('open'));
  }
  close() {
    this.readyState = 3;
  }
  send(message: Uint8Array) {
    const decoder = decoding.createDecoder(message);

    decoding.readVarUint(decoder);

    const firstId = decoding.readVarUint(decoder);

    this.sent.push(
      Array.from({ length: decoding.readVarUint(decoder) }, (_, i) => ({
        id: firstId + i,
        type: decoding.readVarUint(decoder),
        args: unpack(decoding.readVarUint8Array(decoder)),
      })),
    );
  }

  receive(write: (encoder: encoding.Encoder) => void) {
    const encoder = encoding.createEncoder();

    write(encoder);

    this.dispatchEvent(
      new MessageEvent('message', {
        data: encoding.toUint8Array(encoder).slice().buffer,
      }),
    );
  }

  notify(value: unknown) {
    this.receive((encoder) => {
      encoding.writeVarUint(
        encoder,
        RealtimeServerMessageType.DATA_NOTIFICATION,
      );
      encoding.writeVarUint(encoder, 1);
      encoding.writeVarString(encoder, 'page');
      encoding.writeVarString(encoder, 'id');
      encoding.writeVarString(encoder, 'group-id');
      encoding.writeVarUint8Array(encoder, pack(value));
    });
  }
}

const KEY = 'page:id>group-id';

const onReconnect = vi.fn();

const onWriteRefused = vi.fn();

const client = new (RealtimeClient())(
  async () => {},
  undefined,
  onReconnect,
  onWriteRefused,
);
provideRuntimePart('realtime', () => client);

const last = () => sockets[sockets.length - 1];
const types = (socket: FakeWebSocket) =>
  socket.sent.flat().map(({ type }) => type);

describe('RealtimeClient across connections', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('WebSocket', FakeWebSocket);
    client.connect();
    last().open();
  });
  afterEach(async () => {
    client.globalCtx.destroy();
    await vi.runOnlyPendingTimersAsync();
    client.disconnect();
    client.commandBuffer.length = 0;
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** Drops the connection and brings up a new one. */
  const reconnect = () => {
    client.wake({ stale: true });
    last().open();
  };

  it('says when it connects again, for what has to be loaded anew', () => {
    onReconnect.mockClear();

    reconnect();

    expect(onReconnect).toHaveBeenCalledTimes(1);
  });

  it('asks again what was not answered', async () => {
    const value = client.hget('page', 'id', 'group-id');
    await vi.advanceTimersByTimeAsync(0);

    reconnect();

    const [command] = last().sent.flat();
    expect(command.type).toBe(RealtimeCommandType.HGET);

    last().receive((encoder) => {
      encoding.writeVarUint(encoder, RealtimeServerMessageType.RESPONSE);
      encoding.writeVarUint(encoder, 1);
      encoding.writeVarUint(encoder, command.id);
      encoding.writeVarUint8Array(encoder, pack('group'));
    });

    expect(await value).toBe('group');
  });

  const answer = (commandId: number, value: unknown) =>
    last().receive((encoder) => {
      encoding.writeVarUint(encoder, RealtimeServerMessageType.RESPONSE);
      encoding.writeVarUint(encoder, 1);
      encoding.writeVarUint(encoder, commandId);
      encoding.writeVarUint8Array(encoder, pack(value));
    });

  it('keeps a write as unsaved until the server confirms it', async () => {
    client.hset('page', 'id', 'group-id', 'new');
    expect(client.saveState.unsaved).toBe(true);
    await vi.advanceTimersByTimeAsync(1000);

    reconnect();

    const [command] = last().sent.flat();
    expect(command.type).toBe(RealtimeCommandType.HSET);
    expect(client.saveState.unsaved).toBe(true);

    answer(command.id, true);
    await vi.advanceTimersByTimeAsync(0);

    expect(client.saveState.unsaved).toBe(false);
    expect(onWriteRefused).not.toHaveBeenCalled();
  });

  it('says when a write is refused, and asks for what is stored', async () => {
    client.globalCtx.hget('page', 'id', 'group-id');
    await vi.advanceTimersByTimeAsync(0);
    last().notify('old');

    client.hset('page', 'id', 'group-id', 'new');
    await vi.advanceTimersByTimeAsync(1000);
    const command = last().sent.flat().at(-1)!;

    answer(command.id, false);
    await vi.advanceTimersByTimeAsync(0);

    expect(onWriteRefused).toHaveBeenCalledOnce();
    expect(types(last()).at(-1)).toBe(RealtimeCommandType.SUBSCRIBE);
    expect(client.saveState.unsaved).toBe(false);

    last().notify('old');
    expect(client.values[KEY]).toBe('old');
  });

  it('keeps what is set while offline, over the older value that returns', async () => {
    client.globalCtx.hget('page', 'id', 'group-id');
    await vi.advanceTimersByTimeAsync(0);
    last().notify('old');

    client.wake({ stale: true });
    client.hset('page', 'id', 'group-id', 'new');
    await vi.advanceTimersByTimeAsync(1000);
    expect(last().sent).toEqual([]);

    last().open();
    last().notify('old');

    expect(types(last())).toEqual([
      RealtimeCommandType.HSET,
      RealtimeCommandType.SUBSCRIBE,
    ]);
    expect(client.values[KEY]).toBe('new');

    last().notify('newer');
    expect(client.values[KEY]).toBe('newer');
  });

  it('subscribes again, without touching values that did not change', async () => {
    client.globalCtx.hget('page', 'id', 'group-id');
    await vi.advanceTimersByTimeAsync(0);
    last().notify(new Uint8Array([1, 2]));
    await vi.advanceTimersByTimeAsync(0);
    const value = client.values[KEY];

    reconnect();
    expect(types(last())).toEqual([RealtimeCommandType.SUBSCRIBE]);

    last().notify(new Uint8Array([1, 2]));

    expect(client.values[KEY]).toBe(value);
    expect(client.changed.has(KEY)).toBe(false);
  });

  it('asks nothing about an ID it does not know yet', async () => {
    const id = undefined as unknown as string;

    expect(client.globalCtx.hget('group', id, 'is-public')).toBeUndefined();
    expect(
      await client.globalCtx.hgetAsync('group', id, 'is-public'),
    ).toBeUndefined();
    await vi.advanceTimersByTimeAsync(0);

    expect(client.loading).toBe(false);
    expect(last().sent).toEqual([]);
  });
});
