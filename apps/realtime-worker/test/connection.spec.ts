import {
  RealtimeClientMessageType,
  RealtimeCommandType,
  RealtimeServerMessageType,
} from '@deeplib/misc';
import * as decoding from 'lib0/decoding';
import * as encoding from 'lib0/encoding';
import { pack, unpack } from 'msgpackr';
import { describe, expect, it, vi } from 'vitest';

import { RealtimeConnection } from '../src/connection';

function create(options: {
  hget?: (...args: string[]) => Promise<unknown>;
  subscribe?: () => Promise<() => void>;
}) {
  const unsubscribe = vi.fn();
  const socket = {
    addEventListener: vi.fn(),
    send: vi.fn(),
    close: vi.fn(),
  };

  const services = {
    dataAbstraction: {
      hget:
        options.hget ??
        (async (_prefix: string, _suffix: string, field: string) =>
          field === 'user-id' ? 'user-1' : false),
    },
    pubsub: {
      subscribe: options.subscribe ?? (async () => unsubscribe),
    },
  };

  const hub = {
    run: (fn: () => unknown) => fn(),
    services: () => services,
    removeConnection: vi.fn(),
  };

  const connection = new RealtimeConnection(
    hub as any,
    socket as any,
    'session-1',
  );

  return { connection, socket, hub, unsubscribe };
}

describe('RealtimeConnection', () => {
  it('closes for the browser to try again when the database is away', async () => {
    const { connection, socket } = create({
      hget: async () => {
        throw new Error('database is down');
      },
    });

    await expect(connection.setup()).rejects.toThrow(/down/);

    expect(socket.close.mock.calls[0][0]).toBe(1011);
  });

  it('stops listening for notifications when it closes', async () => {
    const { connection, unsubscribe } = create({});

    await connection.setup();
    expect(unsubscribe).not.toHaveBeenCalled();

    connection.destroySocket();
    connection.destroySocket();

    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('stops listening even if it closed while it was subscribing', async () => {
    const unsubscribe = vi.fn();
    let subscribed!: () => void;

    const { connection } = create({
      subscribe: () =>
        new Promise((resolve) => {
          subscribed = () => resolve(unsubscribe);
        }),
    });

    const setup = connection.setup();
    await vi.waitFor(() => expect(subscribed).toBeDefined());

    connection.destroySocket();
    subscribed();
    await setup;

    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });
});

describe('a write', () => {
  /** Sends one HSET and returns what the server says of it. */
  async function write(input: {
    suffix: string;
    value: unknown;
    fail?: boolean;
  }) {
    const { connection, socket } = create({});
    const stored = vi.fn(async () => {
      if (input.fail) {
        throw new Error('database is down');
      }
    });
    Object.assign((connection as any)._hub.services().dataAbstraction, {
      hmset: stored,
    });
    await connection.setup();

    const message = encoding.createEncoder();
    encoding.writeVarUint(message, RealtimeClientMessageType.REQUEST);
    encoding.writeVarUint(message, 7);
    encoding.writeVarUint(message, 1);
    encoding.writeVarUint(message, RealtimeCommandType.HSET);
    encoding.writeVarUint8Array(
      message,
      pack(['user', input.suffix, 'encrypted-name', input.value]),
    );

    const onMessage = socket.addEventListener.mock.calls.find(
      ([type]) => type === 'message',
    )![1];
    onMessage({ data: encoding.toUint8Array(message).slice().buffer });

    await vi.waitFor(() => expect(socket.send).toHaveBeenCalled());

    const answer = decoding.createDecoder(socket.send.mock.calls[0][0]);
    expect(decoding.readVarUint(answer)).toBe(
      RealtimeServerMessageType.RESPONSE,
    );
    expect(decoding.readVarUint(answer)).toBe(1);
    expect(decoding.readVarUint(answer)).toBe(7);

    return { written: unpack(decoding.readVarUint8Array(answer)), stored };
  }

  const name = new Uint8Array([1]);

  it('is confirmed once it is stored', async () => {
    const { written, stored } = await write({ suffix: 'user-1', value: name });

    expect(written).toBe(true);
    expect(stored).toHaveBeenCalledOnce();
  });

  it.each([
    ['of someone else', { suffix: 'user-2', value: name }],
    ['of the wrong type', { suffix: 'user-1', value: 'text' }],
  ])('%s is refused', async (_name, input) => {
    const { written, stored } = await write(input);

    expect(written).toBe(false);
    expect(stored).not.toHaveBeenCalled();
  });

  it('that the database fails is answered as not made', async () => {
    const { written } = await write({
      suffix: 'user-1',
      value: name,
      fail: true,
    });

    expect(written).toBe(false);
  });
});

describe('a subscription', () => {
  it('to a key that names nothing is answered all the same', async () => {
    const { connection, socket } = create({});
    await connection.setup();

    const message = encoding.createEncoder();
    encoding.writeVarUint(message, RealtimeClientMessageType.REQUEST);
    encoding.writeVarUint(message, 0);
    encoding.writeVarUint(message, 1);
    encoding.writeVarUint(message, RealtimeCommandType.SUBSCRIBE);
    encoding.writeVarUint8Array(
      message,
      pack(['group', undefined, 'permanent-deletion-date']),
    );

    const onMessage = socket.addEventListener.mock.calls.find(
      ([type]) => type === 'message',
    )![1];
    onMessage({ data: encoding.toUint8Array(message).slice().buffer });

    await vi.waitFor(() => expect(socket.send).toHaveBeenCalled());

    const answer = decoding.createDecoder(socket.send.mock.calls[0][0]);
    expect(decoding.readVarUint(answer)).toBe(
      RealtimeServerMessageType.DATA_NOTIFICATION,
    );
    expect(decoding.readVarUint(answer)).toBe(1);
    expect(decoding.readVarString(answer)).toBe('group');
    expect(decoding.readVarString(answer)).toBe('undefined');
    expect(decoding.readVarString(answer)).toBe('permanent-deletion-date');
    expect(unpack(decoding.readVarUint8Array(answer))).toBeUndefined();
  });
});
