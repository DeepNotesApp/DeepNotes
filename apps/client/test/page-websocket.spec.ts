// The browser's answer to a merge request replaces the stored updates, so it
// must only be given for a document that holds all of them
import { encodeAllUpdatesUnmergedMessage } from '@deeplib/misc';
import { createSymmetricKeyring } from '@stdlib/crypto';
import { Y } from '@syncedstore/core';
import { describe, expect, it, vi } from 'vitest';
import { Awareness } from 'y-protocols/awareness';

import {
  MAX_ANSWER_BYTES,
  PageWebsocket,
} from '../src/features/canvas/collab/websocket';
import { encryptDocUpdate } from '../src/core/page-crypto';

const pageKeyring = createSymmetricKeyring();

vi.mock('src/core/computed/graph', () => ({
  pageKeyrings: () => () => ({ get: () => pageKeyring }),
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
