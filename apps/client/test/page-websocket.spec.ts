// The browser's answer to a merge request replaces the stored updates, so it
// must only be given for a document that holds all of them
import {
  CollabClientDocMessageType,
  CollabMessageType,
  decodeClientMessage,
  encodeAllUpdatesUnmergedMessage,
  encodeSingleUpdateAckMessage,
  encodeSingleUpdateMessage,
  encodeUpdatesPartMessage,
} from '@deeplib/misc';
import { createSymmetricKeyring } from '@stdlib/crypto';
import { Y } from '@syncedstore/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Awareness } from 'y-protocols/awareness';

import {
  MAX_ANSWER_BYTES,
  MAX_UPDATE_BYTES,
  PageWebsocket,
  RESYNC_DELAY_MS,
} from '../src/features/canvas/collab/websocket';
import type { PendingEdit } from '../src/features/canvas/collab/pending-edits';
import { encryptDocUpdate } from '../src/core/page-crypto';

const pageKeyring = createSymmetricKeyring();

// The key is derived asynchronously: tests can hold it back
const keys = vi.hoisted(() => ({
  held: false,
  arrive: () => {},
}));

vi.mock('src/core/computed/graph', () => ({
  pageKeyrings: () => () => ({
    get: () => (keys.held ? undefined : pageKeyring),
    getAsync: () =>
      new Promise<void>((resolve) => {
        keys.arrive = () => {
          keys.held = false;
          resolve();
        };
      }),
  }),
  pageGroupIds: () => () => ({ getAsync: async () => 'g1' }),
  groupContentKeyrings: () => () => ({ getAsync: async () => undefined }),
}));

vi.stubGlobal('process', { env: { COLLAB_SERVER_URL: 'ws://collab.test' } });

function edit(text: string) {
  const doc = new Y.Doc();

  doc.getText(text).insert(0, text);

  return encryptDocUpdate(pageKeyring, 'p1', Y.encodeStateAsUpdateV2(doc));
}

function receive(updates: Uint8Array[]) {
  const doc = new Y.Doc();
  const notifyError = vi.fn();
  const websocket = new (PageWebsocket())({
    collab: {
      page: { id: 'p1', groupId: 'g1' },
      doc,
      presence: { awareness: new Awareness(doc) },
    } as any,
    notifyError,
  });
  const send = vi.spyOn(websocket, 'send').mockImplementation(() => {});

  const deliver = () =>
    websocket.onMessage(
      encodeAllUpdatesUnmergedMessage({
        updateIndex: updates.length,
        updates,
        createSnapshot: false,
        requestId: new Uint8Array(16),
      }).slice().buffer,
    );

  deliver();

  return { websocket, doc, send, notifyError, deliver };
}

describe('the stored updates of a page', () => {
  it('are merged when all of them can be read', async () => {
    const { websocket, send, notifyError } = receive([edit('a'), edit('b')]);

    await vi.waitFor(() => expect(send).toHaveBeenCalledOnce());

    expect(websocket.incomplete).toBe(false);
    expect(notifyError).not.toHaveBeenCalled();
  });

  it('are not sent back when the answer would not fit in a message', async () => {
    const huge = new Y.Doc();

    huge.getMap('map').set('bytes', new Uint8Array(MAX_ANSWER_BYTES));

    const { send } = receive([
      encryptDocUpdate(pageKeyring, 'p1', Y.encodeStateAsUpdateV2(huge)),
    ]);
    await new Promise((resolve) => setTimeout(resolve));

    expect(send).not.toHaveBeenCalled();
  });

  it('are left alone when one cannot be read, and the user is told once', async () => {
    const { websocket, doc, send, notifyError, deliver } = receive([
      edit('a'),
      new Uint8Array([1, 2, 3]),
      edit('b'),
    ]);

    deliver();
    await new Promise((resolve) => setTimeout(resolve));

    expect(send).not.toHaveBeenCalled();
    expect(websocket.incomplete).toBe(true);
    expect(notifyError).toHaveBeenCalledOnce();

    // What could be read is still shown
    expect(doc.getText('a').toString()).toBe('a');
    expect(doc.getText('b').toString()).toBe('b');
  });
});

describe('a log that arrives in parts', () => {
  const part = (updateIndex: number, updates: Uint8Array[]) =>
    encodeUpdatesPartMessage({ updateIndex, updates }).slice().buffer;

  function connected() {
    const page = receive([]);

    vi.spyOn(page.websocket, 'connected', 'get').mockReturnValue(true);
    page.send.mockClear();

    const last = (updates: Uint8Array[]) =>
      page.websocket.onMessage(
        encodeAllUpdatesUnmergedMessage({
          updateIndex: 9,
          updates,
          createSnapshot: false,
          requestId: new Uint8Array(16),
        }).slice().buffer,
      );
    const sent = () =>
      page.send.mock.calls.map(([bytes]) =>
        decodeClientMessage(bytes as Uint8Array),
      );

    return { ...page, last, sent };
  }

  it('asks for what comes after each part, then merges all of it', async () => {
    const { websocket, doc, last, sent } = connected();

    websocket.onMessage(part(3, [edit('a')]));

    expect(sent()).toEqual([
      {
        type: CollabMessageType.DOC,
        doc: {
          type: CollabClientDocMessageType.NEXT_UPDATES,
          afterIndex: 3,
        },
      },
    ]);

    last([edit('b')]);
    await vi.waitFor(() => expect(sent()).toHaveLength(2));

    expect(sent()[1]).toMatchObject({
      doc: {
        type: CollabClientDocMessageType.ALL_UPDATES_UNMERGED_RESPONSE,
      },
    });
    expect(doc.getText('a').toString()).toBe('a');
    expect(doc.getText('b').toString()).toBe('b');
  });

  it('is not merged when an update of an earlier part cannot be read', async () => {
    const { websocket, last, sent } = connected();

    websocket.onMessage(part(3, [new Uint8Array([1, 2, 3])]));
    last([edit('b')]);
    await new Promise((resolve) => setTimeout(resolve));

    expect(websocket.incomplete).toBe(true);
    // Only the request for the rest
    expect(sent()).toHaveLength(1);
  });

  it('does not send back to the server what a later reading brings', async () => {
    vi.useFakeTimers();

    const { websocket, last, send } = connected();

    last([]);
    await vi.advanceTimersByTimeAsync(300);
    send.mockClear();

    websocket.onMessage(part(3, [edit('later')]));
    last([edit('last')]);
    await vi.advanceTimersByTimeAsync(300);

    expect(
      send.mock.calls
        .map(([bytes]) => decodeClientMessage(bytes as Uint8Array))
        .filter(
          (message) =>
            message.type === CollabMessageType.DOC &&
            message.doc.type === CollabClientDocMessageType.SINGLE_UPDATE,
        ),
    ).toEqual([]);

    vi.useRealTimers();
  });
});

describe('a message that arrives before the page key', () => {
  it('waits for it instead of being lost', async () => {
    keys.held = true;

    const { websocket, doc } = receive([edit('a')]);
    const synced = vi.fn();
    void websocket.synced.then(synced);

    await new Promise((resolve) => setTimeout(resolve));
    expect(synced).not.toHaveBeenCalled();

    keys.arrive();

    await vi.waitFor(() => expect(synced).toHaveBeenCalled());
    expect(doc.getText('a').toString()).toBe('a');
  });
});

describe('a live update that cannot be read', () => {
  it('has everything asked for again, once', async () => {
    vi.useFakeTimers();

    const { websocket } = receive([edit('a')]);
    const wake = vi.spyOn(websocket, 'wake').mockImplementation(() => {});

    const unreadable = encodeSingleUpdateMessage(new Uint8Array([1, 2, 3]));
    websocket.onMessage(unreadable.slice().buffer);
    websocket.onMessage(unreadable.slice().buffer);
    await vi.advanceTimersByTimeAsync(RESYNC_DELAY_MS);
    websocket.onMessage(unreadable.slice().buffer);
    await vi.advanceTimersByTimeAsync(RESYNC_DELAY_MS);

    expect(wake).toHaveBeenCalledExactlyOnceWith({ stale: true });

    vi.useRealTimers();
  });
});

/** A synced page whose connection the test switches on and off. */
function syncedPage() {
  const page = receive([]);
  const network = { up: true };

  vi.spyOn(page.websocket, 'connected', 'get').mockImplementation(
    () => network.up,
  );
  page.send.mockClear();

  const type = async (text: string) => {
    page.doc.getText('t').insert(0, text);
    await vi.advanceTimersByTimeAsync(300);
  };
  const sent = () =>
    page.send.mock.calls
      .map(([bytes]) => decodeClientMessage(bytes as Uint8Array))
      .flatMap((message) =>
        message.type === CollabMessageType.DOC &&
        message.doc.type === CollabClientDocMessageType.SINGLE_UPDATE
          ? [message.doc.updateId]
          : [],
      );
  const ack = (updateId: number) =>
    page.websocket.onMessage(
      encodeSingleUpdateAckMessage(updateId).slice().buffer,
    );

  return { ...page, network, type, sent, ack };
}

describe('changes made here', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('are unsaved until the server confirms them', async () => {
    const { websocket, type, sent, ack } = syncedPage();

    await type('a');
    expect(websocket.saveState.unsaved).toBe(true);
    expect(sent()).toEqual([0]);

    ack(0);
    expect(websocket.saveState.unsaved).toBe(false);
  });

  it('made offline are sent one by one on return, not merged', async () => {
    const { websocket, network, type, sent } = syncedPage();

    network.up = false;
    await type('a');
    await type('b');
    expect(sent()).toEqual([]);
    expect(websocket.saveState.unsaved).toBe(true);

    network.up = true;
    websocket.onOpen();

    expect(sent()).toEqual([0, 1]);
  });

  it('wait for the page key instead of staying behind', async () => {
    const { type, sent } = syncedPage();

    keys.held = true;
    await type('a');
    expect(sent()).toEqual([]);

    keys.arrive();
    await vi.advanceTimersByTimeAsync(0);

    expect(sent()).toEqual([0]);
  });

  it('too large for the server are not sent, and the user is told', async () => {
    const { websocket, doc, sent, notifyError } = syncedPage();

    doc.getMap('map').set('bytes', new Uint8Array(MAX_UPDATE_BYTES));
    await vi.advanceTimersByTimeAsync(300);

    expect(sent()).toEqual([]);
    expect(notifyError).toHaveBeenCalledOnce();
    expect(websocket.saveState).toMatchObject({
      tooLarge: true,
      unsaved: true,
    });
  });
});

describe('changes the server never acknowledged', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function memory() {
    const kept = new Map<string, PendingEdit>();

    return {
      kept,
      put: async (edit: PendingEdit) => void kept.set(edit.id, edit),
      remove: async (id: string) => void kept.delete(id),
      ofPage: async (owner: string, pageId: string) =>
        [...kept.values()].filter(
          (edit) => edit.owner === owner && edit.pageId === pageId,
        ),
    };
  }

  /** A visit to the page, which the server answers or not. */
  function visit(store: ReturnType<typeof memory>, stored: Uint8Array[] = []) {
    const doc = new Y.Doc();
    const notifyError = vi.fn();
    const websocket = new (PageWebsocket())({
      collab: {
        page: { id: 'p1', groupId: 'g1' },
        doc,
        presence: { awareness: new Awareness(doc) },
      } as any,
      notifyError,
      pendingEdits: store,
      userId: 'me',
    });
    const send = vi.spyOn(websocket, 'send').mockImplementation(() => {});
    vi.spyOn(websocket, 'connected', 'get').mockReturnValue(true);

    websocket.onMessage(
      encodeAllUpdatesUnmergedMessage({
        updateIndex: stored.length,
        updates: stored,
        createSnapshot: false,
      }).slice().buffer,
    );

    const sent = () =>
      send.mock.calls
        .map(([bytes]) => decodeClientMessage(bytes as Uint8Array))
        .flatMap((message) =>
          message.type === CollabMessageType.DOC &&
          message.doc.type === CollabClientDocMessageType.SINGLE_UPDATE
            ? [message.doc]
            : [],
        );
    const ack = (updateId: number) =>
      websocket.onMessage(
        encodeSingleUpdateAckMessage(updateId).slice().buffer,
      );
    const tick = () => vi.advanceTimersByTimeAsync(300);

    return { websocket, doc, sent, ack, tick, notifyError };
  }

  it('are kept until it does', async () => {
    const store = memory();
    const page = visit(store);

    page.doc.getText('t').insert(0, 'hello');
    await page.tick();

    expect(store.kept.size).toBe(1);

    page.ack(page.sent()[0]!.updateId);
    await page.tick();

    expect(store.kept.size).toBe(0);
  });

  it('reach it from the next visit, encrypted all the while', async () => {
    const store = memory();
    const first = visit(store);

    first.doc.getText('t').insert(0, 'typed offline');
    // Closed before the change was even sent
    first.websocket.destroy();
    await first.tick();

    const [copy] = [...store.kept.values()];
    expect(Buffer.from(copy!.data).toString()).not.toContain('typed offline');

    const second = visit(store);
    await second.tick();

    expect(second.doc.getText('t').toString()).toBe('typed offline');
    expect(second.sent()).toHaveLength(1);

    second.ack(second.sent()[0]!.updateId);
    await second.tick();

    expect(store.kept.size).toBe(0);
  });

  it('are dropped, and the user told, when the page key was replaced', async () => {
    const store = memory();

    await store.put({
      id: 'old',
      owner: 'me',
      pageId: 'p1',
      data: new Uint8Array([1, 2, 3]),
      savedAt: Date.now(),
    });

    const page = visit(store);
    await page.tick();

    expect(page.notifyError).toHaveBeenCalledOnce();
    expect(store.kept.size).toBe(0);
  });

  it('wait while the page itself cannot be read in full', async () => {
    const store = memory();
    const first = visit(store);

    first.doc.getText('t').insert(0, 'kept');
    await first.tick();

    const second = visit(store, [new Uint8Array([1, 2, 3])]);
    await second.tick();

    expect(second.sent()).toEqual([]);
    expect(store.kept.size).toBe(1);
  });
});
