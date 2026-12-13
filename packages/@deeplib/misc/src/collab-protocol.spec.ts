import { decoding, encoding } from 'lib0';
import { describe, expect, it } from 'vitest';

import {
  CollabClientDocMessageType,
  CollabMessageType,
  CollabServerDocMessageType,
} from './collab';
import {
  decodeClientMessage,
  decodeServerMessage,
  encodeAllUpdatesUnmergedMessage,
  encodeAllUpdatesUnmergedResponseMessage,
  encodeAwarenessMessage,
  encodeKeyRotationValues,
  encodeNextUpdatesMessage,
  encodeSingleUpdateAckMessage,
  encodeSingleUpdateFromClientMessage,
  encodeSingleUpdateMessage,
  encodeUpdatesPartMessage,
} from './collab-protocol';

const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(' ');

const bytes = (...values: number[]) => new Uint8Array(values);

// Installed clients read and write exactly these bytes. A test that fails here
// is a protocol change: it needs a client that still understands the old form.
describe('messages sent to the client', () => {
  it('single update', () => {
    expect(hex(encodeSingleUpdateMessage(bytes(1, 2, 3)))).toBe(
      '00 01 03 01 02 03',
    );
  });

  it('single update acknowledgement, with a multi-byte id', () => {
    expect(hex(encodeSingleUpdateAckMessage(5))).toBe('00 02 05');
    expect(hex(encodeSingleUpdateAckMessage(300))).toBe('00 02 ac 02');
  });

  it('awareness, empty and with updates', () => {
    expect(hex(encodeAwarenessMessage([]))).toBe('01 00');
    expect(hex(encodeAwarenessMessage([bytes(9), bytes(8, 7)]))).toBe(
      '01 02 01 09 02 08 07',
    );
  });

  describe('all updates, unmerged', () => {
    it('plain: no rotation, no snapshot, no request id', () => {
      expect(
        hex(
          encodeAllUpdatesUnmergedMessage({
            updateIndex: 5,
            updates: [bytes(1), bytes(2, 3)],
            createSnapshot: false,
          }),
        ),
      ).toBe('00 00 05 02 01 01 02 02 03 00 00');
    });

    it('a page without updates', () => {
      expect(
        hex(
          encodeAllUpdatesUnmergedMessage({
            updateIndex: 0,
            updates: [],
            createSnapshot: false,
          }),
        ),
      ).toBe('00 00 00 00 00 00');
    });

    it('with a snapshot to create, the request id comes last', () => {
      expect(
        hex(
          encodeAllUpdatesUnmergedMessage({
            updateIndex: 1,
            updates: [],
            createSnapshot: true,
            requestId: bytes(0xdd),
          }),
        ),
      ).toBe('00 00 01 00 00 01 01 dd');
    });

    it('with key rotation: the values are inlined without a length prefix', () => {
      const rotationValues = encodeKeyRotationValues({
        encryptedRelativeTitle: bytes(0xaa),
        encryptedAbsoluteTitle: bytes(0xbb),
        snapshotKeys: [{ id: 's1', encryptedSymmetricKey: bytes(0xcc) }],
      });

      expect(hex(rotationValues)).toBe('01 aa 01 bb 01 02 73 31 01 cc');

      expect(
        hex(
          encodeAllUpdatesUnmergedMessage({
            updateIndex: 5,
            updates: [],
            rotationValues,
            createSnapshot: true,
            requestId: bytes(0xdd),
          }),
        ),
      ).toBe('00 00 05 00 01 01 aa 01 bb 01 02 73 31 01 cc 01 01 dd');
    });

    it('key rotation values without snapshots', () => {
      expect(
        hex(
          encodeKeyRotationValues({
            encryptedRelativeTitle: bytes(1),
            encryptedAbsoluteTitle: bytes(2),
            snapshotKeys: [],
          }),
        ),
      ).toBe('01 01 01 02 00');
    });
  });
});

// What the client writes (`collab/websocket.ts`), built here field by field
function clientAllUpdatesResponse(
  fields: {
    rotation?: boolean;
    snapshot?: boolean;
  } = {},
) {
  const encoder = encoding.createEncoder();

  encoding.writeVarUint(encoder, CollabMessageType.DOC);
  encoding.writeVarUint(
    encoder,
    CollabClientDocMessageType.ALL_UPDATES_UNMERGED_RESPONSE,
  );

  encoding.writeVarUint8Array(encoder, bytes(0xaa, 0xbb)); // request id

  encoding.writeUint8(encoder, fields.rotation ? 1 : 0);

  if (fields.rotation) {
    encoding.writeVarUint8Array(encoder, bytes(0x01)); // keyring
    encoding.writeVarUint8Array(encoder, bytes(0x02)); // relative title
    encoding.writeVarUint8Array(encoder, bytes(0x03)); // absolute title
    encoding.writeVarUint(encoder, 2);
    encoding.writeVarString(encoder, 'snap-a');
    encoding.writeVarUint8Array(encoder, bytes(0x0a));
    encoding.writeVarString(encoder, 'snap-b');
    encoding.writeVarUint8Array(encoder, bytes(0x0b));
  }

  encoding.writeVarUint(encoder, 42); // update index
  encoding.writeVarUint8Array(encoder, bytes(7, 7, 7)); // update

  encoding.writeUint8(encoder, fields.snapshot ? 1 : 0);

  if (fields.snapshot) {
    encoding.writeVarUint8Array(encoder, bytes(0x51)); // symmetric key
    encoding.writeVarUint8Array(encoder, bytes(0x52, 0x53)); // data
  }

  return encoding.toUint8Array(encoder);
}

describe('messages from the client', () => {
  it('single update', () => {
    expect(decodeClientMessage(bytes(0, 1, 7, 3, 1, 2, 3))).toEqual({
      type: CollabMessageType.DOC,
      doc: {
        type: CollabClientDocMessageType.SINGLE_UPDATE,
        updateId: 7,
        encryptedData: bytes(1, 2, 3),
      },
    });
  });

  it('awareness', () => {
    expect(decodeClientMessage(bytes(1, 2, 1, 9, 2, 8, 7))).toEqual({
      type: CollabMessageType.AWARENESS,
      updates: [bytes(9), bytes(8, 7)],
    });
  });

  it('the response to all updates, with nothing optional', () => {
    expect(decodeClientMessage(clientAllUpdatesResponse())).toEqual({
      type: CollabMessageType.DOC,
      doc: {
        type: CollabClientDocMessageType.ALL_UPDATES_UNMERGED_RESPONSE,
        requestId: bytes(0xaa, 0xbb),
        rotation: undefined,
        updateIndex: 42,
        encryptedUpdate: bytes(7, 7, 7),
        snapshot: undefined,
      },
    });
  });

  it('the response to all updates, with rotation and snapshot', () => {
    const message = decodeClientMessage(
      clientAllUpdatesResponse({ rotation: true, snapshot: true }),
    );

    expect(message).toMatchObject({
      doc: {
        requestId: bytes(0xaa, 0xbb),
        rotation: {
          encryptedKeyring: bytes(1),
          encryptedRelativeTitle: bytes(2),
          encryptedAbsoluteTitle: bytes(3),
        },
        updateIndex: 42,
        encryptedUpdate: bytes(7, 7, 7),
        snapshot: {
          encryptedSymmetricKey: bytes(0x51),
          encryptedData: bytes(0x52, 0x53),
        },
      },
    });

    // The snapshot keys keep their ids, in order
    expect(
      Array.from((message as any).doc.rotation.encryptedSnapshotSymmetricKeys),
    ).toEqual([
      ['snap-a', bytes(0x0a)],
      ['snap-b', bytes(0x0b)],
    ]);
  });

  it('refuses unknown message types', () => {
    expect(() => decodeClientMessage(bytes(9))).toThrow('Unknown message type');
    expect(() => decodeClientMessage(bytes(0, 9))).toThrow(
      'Unknown sync message type',
    );
  });

  it('refuses a message that ends too soon, whatever the cut', () => {
    const full = clientAllUpdatesResponse({ rotation: true, snapshot: true });

    for (let length = 0; length < full.length; length++) {
      expect(() => decodeClientMessage(full.slice(0, length))).toThrow();
    }
  });

  it('is what the server encoder produces when read back as a client would', () => {
    // The client reads the server message with these steps
    const message = encodeAllUpdatesUnmergedMessage({
      updateIndex: 3,
      updates: [bytes(1), bytes(2)],
      rotationValues: encodeKeyRotationValues({
        encryptedRelativeTitle: bytes(5),
        encryptedAbsoluteTitle: bytes(6),
        snapshotKeys: [{ id: 'x', encryptedSymmetricKey: bytes(7) }],
      }),
      createSnapshot: true,
      requestId: bytes(9),
    });

    const decoder = decoding.createDecoder(message);

    expect(decoding.readVarUint(decoder)).toBe(CollabMessageType.DOC);
    expect(decoding.readVarUint(decoder)).toBe(0);
    expect(decoding.readVarUint(decoder)).toBe(3);

    const count = decoding.readVarUint(decoder);

    expect(count).toBe(2);

    for (let i = 0; i < count; i++) {
      decoding.readVarUint8Array(decoder);
    }

    expect(decoding.readUint8(decoder)).toBe(1);
    expect(decoding.readVarUint8Array(decoder)).toEqual(bytes(5));
    expect(decoding.readVarUint8Array(decoder)).toEqual(bytes(6));
    expect(decoding.readVarUint(decoder)).toBe(1);
    expect(decoding.readVarString(decoder)).toBe('x');
    expect(decoding.readVarUint8Array(decoder)).toEqual(bytes(7));
    expect(decoding.readUint8(decoder)).toBe(1);
    expect(decoding.readVarUint8Array(decoder)).toEqual(bytes(9));
    expect(decoding.hasContent(decoder)).toBe(false);
  });
});

describe('messages the client sends', () => {
  it('single update, pinned and read back', () => {
    const message = encodeSingleUpdateFromClientMessage({
      updateId: 7,
      encryptedData: bytes(1, 2, 3),
    });

    expect(hex(message)).toBe('00 01 07 03 01 02 03');
    expect(decodeClientMessage(message)).toEqual({
      type: CollabMessageType.DOC,
      doc: {
        type: CollabClientDocMessageType.SINGLE_UPDATE,
        updateId: 7,
        encryptedData: bytes(1, 2, 3),
      },
    });
  });

  it('the answer to a request, plain: pinned and read back', () => {
    const response = {
      requestId: bytes(9),
      updateIndex: 5,
      encryptedUpdate: bytes(0xaa),
    };

    const message = encodeAllUpdatesUnmergedResponseMessage(response);

    expect(hex(message)).toBe('00 00 01 09 00 05 01 aa 00');
    expect(decodeClientMessage(message)).toEqual({
      type: CollabMessageType.DOC,
      doc: {
        type: CollabClientDocMessageType.ALL_UPDATES_UNMERGED_RESPONSE,
        ...response,
        rotation: undefined,
        snapshot: undefined,
      },
    });
  });

  it('the answer with a rotation and a snapshot reads back whole, keys in order', () => {
    const response = {
      requestId: bytes(1, 2),
      rotation: {
        encryptedKeyring: bytes(10),
        encryptedRelativeTitle: bytes(11, 12),
        encryptedAbsoluteTitle: bytes(13),
        encryptedSnapshotSymmetricKeys: new Map([
          ['snap-b', bytes(20)],
          ['snap-a', bytes(21, 22)],
        ]),
      },
      updateIndex: 300,
      encryptedUpdate: bytes(30, 31),
      snapshot: {
        encryptedSymmetricKey: bytes(40),
        encryptedData: bytes(41, 42, 43),
      },
    };

    const decoded = decodeClientMessage(
      encodeAllUpdatesUnmergedResponseMessage(response),
    );

    expect(decoded).toEqual({
      type: CollabMessageType.DOC,
      doc: {
        type: CollabClientDocMessageType.ALL_UPDATES_UNMERGED_RESPONSE,
        ...response,
      },
    });
    expect(
      decoded.type === CollabMessageType.DOC &&
        decoded.doc.type ===
          CollabClientDocMessageType.ALL_UPDATES_UNMERGED_RESPONSE && [
          ...(decoded.doc.rotation?.encryptedSnapshotSymmetricKeys.keys() ??
            []),
        ],
    ).toEqual(['snap-b', 'snap-a']);
  });
});

describe('messages the client reads', () => {
  it('awareness', () => {
    expect(
      decodeServerMessage(encodeAwarenessMessage([bytes(9), bytes(8, 7)])),
    ).toEqual({
      type: CollabMessageType.AWARENESS,
      updates: [bytes(9), bytes(8, 7)],
    });
  });

  it('single update and its acknowledgement', () => {
    expect(decodeServerMessage(encodeSingleUpdateMessage(bytes(1, 2)))).toEqual(
      {
        type: CollabMessageType.DOC,
        doc: {
          type: CollabServerDocMessageType.SINGLE_UPDATE,
          encryptedData: bytes(1, 2),
        },
      },
    );

    expect(decodeServerMessage(encodeSingleUpdateAckMessage(300))).toEqual({
      type: CollabMessageType.DOC,
      doc: {
        type: CollabServerDocMessageType.SINGLE_UPDATE_ACK,
        updateId: 300,
      },
    });
  });

  it('all updates, with no request to answer', () => {
    expect(
      decodeServerMessage(
        encodeAllUpdatesUnmergedMessage({
          updateIndex: 5,
          updates: [bytes(1), bytes(2, 3)],
          createSnapshot: false,
        }),
      ),
    ).toEqual({
      type: CollabMessageType.DOC,
      doc: {
        type: CollabServerDocMessageType.ALL_UPDATES_UNMERGED,
        updateIndex: 5,
        updates: [bytes(1), bytes(2, 3)],
        rotation: undefined,
        createSnapshot: false,
        requestId: undefined,
      },
    });
  });

  it('all updates, with a rotation and a request to answer', () => {
    const decoded = decodeServerMessage(
      encodeAllUpdatesUnmergedMessage({
        updateIndex: 2,
        updates: [bytes(1)],
        rotationValues: encodeKeyRotationValues({
          encryptedRelativeTitle: bytes(5),
          encryptedAbsoluteTitle: bytes(6, 7),
          snapshotKeys: [
            { id: 's1', encryptedSymmetricKey: bytes(8) },
            { id: 's2', encryptedSymmetricKey: bytes(9) },
          ],
        }),
        createSnapshot: true,
        requestId: bytes(4, 4),
      }),
    );

    expect(decoded).toEqual({
      type: CollabMessageType.DOC,
      doc: {
        type: CollabServerDocMessageType.ALL_UPDATES_UNMERGED,
        updateIndex: 2,
        updates: [bytes(1)],
        rotation: {
          encryptedRelativeTitle: bytes(5),
          encryptedAbsoluteTitle: bytes(6, 7),
          encryptedSnapshotSymmetricKeys: new Map([
            ['s1', bytes(8)],
            ['s2', bytes(9)],
          ]),
        },
        createSnapshot: true,
        requestId: bytes(4, 4),
      },
    });
  });

  it('throws on a type it does not know, or when the bytes run out', () => {
    expect(() => decodeServerMessage(bytes(9))).toThrow('Unknown message type');
    expect(() => decodeServerMessage(bytes(0, 9))).toThrow(
      'Unknown sync message type',
    );
    expect(() => decodeServerMessage(bytes(0, 0, 1, 5, 1))).toThrow();
  });
});

describe('a log sent in parts', () => {
  it('has one part as DOC, 3, its last index and its updates', () => {
    const message = encodeUpdatesPartMessage({
      updateIndex: 200,
      updates: [bytes(1, 2), bytes(3)],
    });

    expect(hex(message)).toBe('00 03 c8 01 02 02 01 02 01 03');
    expect(decodeServerMessage(message)).toEqual({
      type: CollabMessageType.DOC,
      doc: {
        type: CollabServerDocMessageType.UPDATES_PART,
        updateIndex: 200,
        updates: [bytes(1, 2), bytes(3)],
      },
    });
  });

  it('is asked for further by DOC, 2 and that index', () => {
    const message = encodeNextUpdatesMessage(200);

    expect(hex(message)).toBe('00 02 c8 01');
    expect(decodeClientMessage(message)).toEqual({
      type: CollabMessageType.DOC,
      doc: {
        type: CollabClientDocMessageType.NEXT_UPDATES,
        afterIndex: 200,
      },
    });
  });
});
