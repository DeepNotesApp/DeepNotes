// The bytes of the collab protocol, in both directions, apart from sockets,
// locks, keys and the database, so that they can be tested. The server
// (`apps/collab-worker`) and the client (`apps/client/.../collab/websocket.ts`)
// both use this one definition. Installed clients speak these formats: change
// them only in a way old clients still understand. `collab-protocol.spec.ts`
// pins every message to its exact bytes and round-trips each direction.
import { decoding, encoding } from 'lib0';

import {
  CollabClientDocMessageType,
  CollabMessageType,
  CollabServerDocMessageType,
} from './collab';

// Server to client

export interface KeyRotationValues {
  encryptedRelativeTitle: Uint8Array;
  encryptedAbsoluteTitle: Uint8Array;
  snapshotKeys: { id: string; encryptedSymmetricKey: Uint8Array }[];
}

/** What the client needs to rotate the page key. Sent inside the message below. */
export function encodeKeyRotationValues(values: KeyRotationValues) {
  const encoder = encoding.createEncoder();

  encoding.writeVarUint8Array(encoder, values.encryptedRelativeTitle);
  encoding.writeVarUint8Array(encoder, values.encryptedAbsoluteTitle);

  encoding.writeVarUint(encoder, values.snapshotKeys.length);

  for (const snapshotKey of values.snapshotKeys) {
    encoding.writeVarString(encoder, snapshotKey.id);
    encoding.writeVarUint8Array(encoder, snapshotKey.encryptedSymmetricKey);
  }

  return encoding.toUint8Array(encoder);
}

export interface AllUpdatesUnmergedMessage {
  /** Index of the last update; 0 when there is none */
  updateIndex: number;
  updates: Uint8Array[];

  /** Output of `encodeKeyRotationValues`, when the key is due for rotation */
  rotationValues?: Uint8Array;

  createSnapshot: boolean;

  /**
   * Written only when the client has something to answer: a rotation, a
   * snapshot or just the merged updates
   */
  requestId?: Uint8Array;
}

export function encodeAllUpdatesUnmergedMessage(
  message: AllUpdatesUnmergedMessage,
) {
  const encoder = encoding.createEncoder();

  encoding.writeVarUint(encoder, CollabMessageType.DOC);
  encoding.writeVarUint(
    encoder,
    CollabServerDocMessageType.ALL_UPDATES_UNMERGED,
  );

  encoding.writeVarUint(encoder, message.updateIndex);
  encoding.writeVarUint(encoder, message.updates.length);

  for (const update of message.updates) {
    encoding.writeVarUint8Array(encoder, update);
  }

  encoding.writeUint8(encoder, message.rotationValues != null ? 1 : 0);

  if (message.rotationValues != null) {
    encoding.writeUint8Array(encoder, message.rotationValues);
  }

  encoding.writeUint8(encoder, message.createSnapshot ? 1 : 0);

  if (message.requestId != null) {
    encoding.writeVarUint8Array(encoder, message.requestId);
  }

  return encoding.toUint8Array(encoder);
}

/**
 * A page's stored updates, when they are too much for one message: sent only to
 * a client that asked for parts, which answers each with
 * `encodeNextUpdatesMessage`. The last of them arrive as an
 * `ALL_UPDATES_UNMERGED` message.
 */
export function encodeUpdatesPartMessage(message: {
  /** Index of the last update of the part */
  updateIndex: number;
  updates: Uint8Array[];
}) {
  const encoder = encoding.createEncoder();

  encoding.writeVarUint(encoder, CollabMessageType.DOC);
  encoding.writeVarUint(encoder, CollabServerDocMessageType.UPDATES_PART);

  encoding.writeVarUint(encoder, message.updateIndex);
  encoding.writeVarUint(encoder, message.updates.length);

  for (const update of message.updates) {
    encoding.writeVarUint8Array(encoder, update);
  }

  return encoding.toUint8Array(encoder);
}

export function encodeSingleUpdateMessage(encryptedData: Uint8Array) {
  const encoder = encoding.createEncoder();

  encoding.writeVarUint(encoder, CollabMessageType.DOC);
  encoding.writeVarUint(encoder, CollabServerDocMessageType.SINGLE_UPDATE);

  encoding.writeVarUint8Array(encoder, encryptedData);

  return encoding.toUint8Array(encoder);
}

export function encodeSingleUpdateAckMessage(updateId: number) {
  const encoder = encoding.createEncoder();

  encoding.writeVarUint(encoder, CollabMessageType.DOC);
  encoding.writeVarUint(encoder, CollabServerDocMessageType.SINGLE_UPDATE_ACK);

  encoding.writeVarUint(encoder, updateId);

  return encoding.toUint8Array(encoder);
}

export function encodeAwarenessMessage(updates: Uint8Array[]) {
  const encoder = encoding.createEncoder();

  encoding.writeVarUint(encoder, CollabMessageType.AWARENESS);

  encoding.writeVarUint(encoder, updates.length);

  for (const update of updates) {
    encoding.writeVarUint8Array(encoder, update);
  }

  return encoding.toUint8Array(encoder);
}

// Client to server

// lib0 answers `undefined` for a byte past the end instead of throwing
function readFlag(decoder: decoding.Decoder) {
  if (!decoding.hasContent(decoder)) {
    throw new Error('Message ended too soon.');
  }

  return decoding.readUint8(decoder) === 1;
}

export type ClientMessage =
  | { type: CollabMessageType.AWARENESS; updates: Uint8Array[] }
  | { type: CollabMessageType.DOC; doc: ClientDocMessage };

export type ClientDocMessage =
  | {
      type: CollabClientDocMessageType.SINGLE_UPDATE;
      updateId: number;
      encryptedData: Uint8Array;
    }
  | {
      type: CollabClientDocMessageType.NEXT_UPDATES;
      /** The `updateIndex` of the part received */
      afterIndex: number;
    }
  | ({
      type: CollabClientDocMessageType.ALL_UPDATES_UNMERGED_RESPONSE;
    } & AllUpdatesUnmergedResponse);

export interface AllUpdatesUnmergedResponse {
  requestId: Uint8Array;

  rotation?: {
    encryptedKeyring: Uint8Array;
    encryptedRelativeTitle: Uint8Array;
    encryptedAbsoluteTitle: Uint8Array;
    encryptedSnapshotSymmetricKeys: Map<string, Uint8Array>;
  };

  updateIndex: number;
  encryptedUpdate: Uint8Array;

  snapshot?: {
    encryptedSymmetricKey: Uint8Array;
    encryptedData: Uint8Array;
  };
}

/** Throws on a type it does not know, or on bytes that run out. */
export function decodeClientMessage(bytes: Uint8Array): ClientMessage {
  const decoder = decoding.createDecoder(bytes);

  const type = decoding.readVarUint(decoder);

  switch (type) {
    case CollabMessageType.AWARENESS: {
      const count = decoding.readVarUint(decoder);

      const updates: Uint8Array[] = [];

      for (let i = 0; i < count; i++) {
        updates.push(decoding.readVarUint8Array(decoder));
      }

      return { type, updates };
    }

    case CollabMessageType.DOC:
      return { type, doc: decodeClientDocMessage(decoder) };

    default:
      throw new Error('Unknown message type');
  }
}

function decodeClientDocMessage(decoder: decoding.Decoder): ClientDocMessage {
  const type = decoding.readVarUint(decoder);

  switch (type) {
    case CollabClientDocMessageType.SINGLE_UPDATE:
      return {
        type,
        updateId: decoding.readVarUint(decoder),
        encryptedData: decoding.readVarUint8Array(decoder),
      };

    case CollabClientDocMessageType.ALL_UPDATES_UNMERGED_RESPONSE:
      return {
        type,
        ...decodeAllUpdatesUnmergedResponse(decoder),
      };

    case CollabClientDocMessageType.NEXT_UPDATES:
      return { type, afterIndex: decoding.readVarUint(decoder) };

    default:
      throw new Error('Unknown sync message type');
  }
}

function decodeAllUpdatesUnmergedResponse(
  decoder: decoding.Decoder,
): AllUpdatesUnmergedResponse {
  const requestId = decoding.readVarUint8Array(decoder);

  let rotation: AllUpdatesUnmergedResponse['rotation'];

  if (readFlag(decoder)) {
    const encryptedKeyring = decoding.readVarUint8Array(decoder);
    const encryptedRelativeTitle = decoding.readVarUint8Array(decoder);
    const encryptedAbsoluteTitle = decoding.readVarUint8Array(decoder);

    const encryptedSnapshotSymmetricKeys = new Map<string, Uint8Array>();

    // The count must be read only once
    const count = decoding.readVarUint(decoder);

    for (let i = 0; i < count; ++i) {
      const snapshotId = decoding.readVarString(decoder);

      encryptedSnapshotSymmetricKeys.set(
        snapshotId,
        decoding.readVarUint8Array(decoder),
      );
    }

    rotation = {
      encryptedKeyring,
      encryptedRelativeTitle,
      encryptedAbsoluteTitle,
      encryptedSnapshotSymmetricKeys,
    };
  }

  const updateIndex = decoding.readVarUint(decoder);
  const encryptedUpdate = decoding.readVarUint8Array(decoder);

  let snapshot: AllUpdatesUnmergedResponse['snapshot'];

  if (readFlag(decoder)) {
    snapshot = {
      encryptedSymmetricKey: decoding.readVarUint8Array(decoder),
      encryptedData: decoding.readVarUint8Array(decoder),
    };
  }

  return {
    requestId,
    rotation,
    updateIndex,
    encryptedUpdate,
    snapshot,
  };
}

// Client to server

export function encodeSingleUpdateFromClientMessage(input: {
  updateId: number;
  encryptedData: Uint8Array;
}) {
  const encoder = encoding.createEncoder();

  encoding.writeVarUint(encoder, CollabMessageType.DOC);
  encoding.writeVarUint(encoder, CollabClientDocMessageType.SINGLE_UPDATE);

  encoding.writeVarUint(encoder, input.updateId);
  encoding.writeVarUint8Array(encoder, input.encryptedData);

  return encoding.toUint8Array(encoder);
}

/** Asks for the stored updates after those of an `UPDATES_PART` message. */
export function encodeNextUpdatesMessage(afterIndex: number) {
  const encoder = encoding.createEncoder();

  encoding.writeVarUint(encoder, CollabMessageType.DOC);
  encoding.writeVarUint(encoder, CollabClientDocMessageType.NEXT_UPDATES);

  encoding.writeVarUint(encoder, afterIndex);

  return encoding.toUint8Array(encoder);
}

/** The client's answer to a rotation or snapshot request. */
export function encodeAllUpdatesUnmergedResponseMessage(
  response: AllUpdatesUnmergedResponse,
) {
  const encoder = encoding.createEncoder();

  encoding.writeVarUint(encoder, CollabMessageType.DOC);
  encoding.writeVarUint(
    encoder,
    CollabClientDocMessageType.ALL_UPDATES_UNMERGED_RESPONSE,
  );

  encoding.writeVarUint8Array(encoder, response.requestId);

  encoding.writeUint8(encoder, response.rotation != null ? 1 : 0);

  if (response.rotation != null) {
    encoding.writeVarUint8Array(encoder, response.rotation.encryptedKeyring);
    encoding.writeVarUint8Array(
      encoder,
      response.rotation.encryptedRelativeTitle,
    );
    encoding.writeVarUint8Array(
      encoder,
      response.rotation.encryptedAbsoluteTitle,
    );

    encoding.writeVarUint(
      encoder,
      response.rotation.encryptedSnapshotSymmetricKeys.size,
    );

    for (const [id, key] of response.rotation.encryptedSnapshotSymmetricKeys) {
      encoding.writeVarString(encoder, id);
      encoding.writeVarUint8Array(encoder, key);
    }
  }

  encoding.writeVarUint(encoder, response.updateIndex);
  encoding.writeVarUint8Array(encoder, response.encryptedUpdate);

  encoding.writeUint8(encoder, response.snapshot != null ? 1 : 0);

  if (response.snapshot != null) {
    encoding.writeVarUint8Array(
      encoder,
      response.snapshot.encryptedSymmetricKey,
    );
    encoding.writeVarUint8Array(encoder, response.snapshot.encryptedData);
  }

  return encoding.toUint8Array(encoder);
}

// Server to client

export type ServerMessage =
  | { type: CollabMessageType.AWARENESS; updates: Uint8Array[] }
  | { type: CollabMessageType.DOC; doc: ServerDocMessage };

export type ServerDocMessage =
  | {
      type: CollabServerDocMessageType.ALL_UPDATES_UNMERGED;
      updateIndex: number;
      updates: Uint8Array[];

      /** What the client needs to rotate the page key, if it is due */
      rotation?: {
        encryptedRelativeTitle: Uint8Array;
        encryptedAbsoluteTitle: Uint8Array;
        encryptedSnapshotSymmetricKeys: Map<string, Uint8Array>;
      };

      createSnapshot: boolean;

      /** Present when the client has something to answer */
      requestId?: Uint8Array;
    }
  | {
      type: CollabServerDocMessageType.UPDATES_PART;
      updateIndex: number;
      updates: Uint8Array[];
    }
  | {
      type: CollabServerDocMessageType.SINGLE_UPDATE;
      encryptedData: Uint8Array;
    }
  | { type: CollabServerDocMessageType.SINGLE_UPDATE_ACK; updateId: number };

/** Throws on a type it does not know, or on bytes that run out. */
export function decodeServerMessage(bytes: Uint8Array): ServerMessage {
  const decoder = decoding.createDecoder(bytes);

  const type = decoding.readVarUint(decoder);

  switch (type) {
    case CollabMessageType.AWARENESS: {
      const count = decoding.readVarUint(decoder);

      const updates: Uint8Array[] = [];

      for (let i = 0; i < count; i++) {
        updates.push(decoding.readVarUint8Array(decoder));
      }

      return { type, updates };
    }

    case CollabMessageType.DOC:
      return { type, doc: decodeServerDocMessage(decoder) };

    default:
      throw new Error('Unknown message type');
  }
}

function decodeServerDocMessage(decoder: decoding.Decoder): ServerDocMessage {
  const type = decoding.readVarUint(decoder);

  switch (type) {
    case CollabServerDocMessageType.ALL_UPDATES_UNMERGED: {
      const updateIndex = decoding.readVarUint(decoder);

      const updates: Uint8Array[] = [];

      for (let i = decoding.readVarUint(decoder); i > 0; i--) {
        updates.push(decoding.readVarUint8Array(decoder));
      }

      let rotation: Extract<
        ServerDocMessage,
        { type: CollabServerDocMessageType.ALL_UPDATES_UNMERGED }
      >['rotation'];

      if (readFlag(decoder)) {
        const encryptedRelativeTitle = decoding.readVarUint8Array(decoder);
        const encryptedAbsoluteTitle = decoding.readVarUint8Array(decoder);

        const encryptedSnapshotSymmetricKeys = new Map<string, Uint8Array>();

        for (let i = decoding.readVarUint(decoder); i > 0; i--) {
          const snapshotId = decoding.readVarString(decoder);

          encryptedSnapshotSymmetricKeys.set(
            snapshotId,
            decoding.readVarUint8Array(decoder),
          );
        }

        rotation = {
          encryptedRelativeTitle,
          encryptedAbsoluteTitle,
          encryptedSnapshotSymmetricKeys,
        };
      }

      const createSnapshot = readFlag(decoder);

      const requestId = decoding.hasContent(decoder)
        ? decoding.readVarUint8Array(decoder)
        : undefined;

      return {
        type,
        updateIndex,
        updates,
        rotation,
        createSnapshot,
        requestId,
      };
    }

    case CollabServerDocMessageType.UPDATES_PART: {
      const updateIndex = decoding.readVarUint(decoder);

      const updates: Uint8Array[] = [];

      for (let i = decoding.readVarUint(decoder); i > 0; i--) {
        updates.push(decoding.readVarUint8Array(decoder));
      }

      return { type, updateIndex, updates };
    }

    case CollabServerDocMessageType.SINGLE_UPDATE:
      return { type, encryptedData: decoding.readVarUint8Array(decoder) };

    case CollabServerDocMessageType.SINGLE_UPDATE_ACK:
      return { type, updateId: decoding.readVarUint(decoder) };

    default:
      throw new Error('Unknown sync message type');
  }
}
