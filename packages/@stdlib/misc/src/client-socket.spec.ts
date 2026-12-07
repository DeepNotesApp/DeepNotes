import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ClientSocket } from './client-socket';

class FakeWebSocket extends EventTarget {
  static readonly OPEN = 1;
  static readonly all: FakeWebSocket[] = [];

  readyState = 0;
  closed = false;

  constructor(readonly url: string) {
    super();
    FakeWebSocket.all.push(this);
  }

  open() {
    this.readyState = 1;
    this.dispatchEvent(new Event('open'));
  }
  receive() {
    this.dispatchEvent(new MessageEvent('message', { data: 'x' }));
  }
  fail() {
    this.readyState = 3;
    this.dispatchEvent(new Event('close'));
  }
  close() {
    this.closed = true;
    this.readyState = 3;
  }
  send() {}
}

const last = () => FakeWebSocket.all[FakeWebSocket.all.length - 1];

describe('ClientSocket', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0);
    vi.stubGlobal('WebSocket', FakeWebSocket);
    FakeWebSocket.all.length = 0;
  });
  afterEach(() => {
    ClientSocket().live.forEach((socket) => socket.disconnect());
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const create = (beforeConnect?: () => Promise<boolean>) =>
    new (ClientSocket())('wss://example', beforeConnect);

  it('opens no connection until it is ready, and retries meanwhile', async () => {
    const ready = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
    const socket = create(ready);
    const connected = vi.fn();

    socket.connect();
    socket.connect();
    void socket.connectPromise?.then(connected);
    await vi.advanceTimersByTimeAsync(0);

    expect(FakeWebSocket.all).toHaveLength(0);
    expect(ready).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(500);
    last().open();
    await vi.advanceTimersByTimeAsync(0);

    expect(FakeWebSocket.all).toHaveLength(1);
    expect(connected).toHaveBeenCalled();
  });

  it('waits longer each time a connection is closed without a message', async () => {
    create().connect();

    for (const delay of [500, 1000, 2000, 4000, 5000, 5000]) {
      const count = FakeWebSocket.all.length;

      last().open();
      last().fail();
      await vi.advanceTimersByTimeAsync(delay - 1);
      expect(FakeWebSocket.all).toHaveLength(count);
      await vi.advanceTimersByTimeAsync(1);
      expect(FakeWebSocket.all).toHaveLength(count + 1);
    }

    last().open();
    last().receive();
    last().fail();
    await vi.advanceTimersByTimeAsync(500);

    expect(FakeWebSocket.all).toHaveLength(8);
  });

  it('replaces a socket that never opens', async () => {
    create().connect();

    await vi.advanceTimersByTimeAsync(15_500);

    expect(FakeWebSocket.all).toHaveLength(2);
    expect(FakeWebSocket.all[0].closed).toBe(true);
  });

  it('on waking, replaces open sockets only if they are stale', () => {
    const socket = create();
    const lost = vi.spyOn(socket, 'onSocketLost');

    socket.connect();
    last().open();

    ClientSocket().wake({ stale: false });
    expect(FakeWebSocket.all).toHaveLength(1);

    ClientSocket().wake({ stale: true });
    expect(FakeWebSocket.all).toHaveLength(2);
    expect(FakeWebSocket.all[0].closed).toBe(true);
    expect(lost).toHaveBeenCalledTimes(1);
  });

  it('on waking, does not wait for the retry', () => {
    create().connect();
    last().fail();

    ClientSocket().wake({ stale: false });

    expect(FakeWebSocket.all).toHaveLength(2);
  });

  it('stays disconnected: no pending retry, preparation or wake revives it', async () => {
    const retrying = create();
    retrying.connect();
    last().fail();
    retrying.disconnect();

    const preparing = create(async () => true);
    preparing.connect();
    preparing.disconnect();

    const connecting = create();
    connecting.connect();
    connecting.disconnect();

    ClientSocket().wake({ stale: true });
    await vi.advanceTimersByTimeAsync(60_000);

    expect(FakeWebSocket.all).toHaveLength(2);
    expect(last().closed).toBe(true);
  });
});
