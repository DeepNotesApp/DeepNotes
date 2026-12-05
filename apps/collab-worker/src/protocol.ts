// The bytes of the collab protocol, apart from sockets, locks and the
// database, so that they can be tested. Installed clients speak these
// formats (`apps/client/.../collab/websocket.ts` is the other end): change
// them only in a way old clients still understand. `test/protocol.spec.ts`
// pins every message to its exact bytes.
import {
  CollabClientDocMessageType,
  CollabMessageType,
  CollabServerDocMessageType,
} from '@deeplib/misc';
import { decoding, encoding } from 'lib0';

export { CollabClientDocMessageType, CollabMessageType };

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

  /** Written only when the client has something to answer (rotation or snapshot) */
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
