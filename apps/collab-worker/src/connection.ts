import { getAllPageUpdates, insertPageSnapshot } from '@deeplib/data';
import { PageSnapshotModel, PageUpdateModel } from '@deeplib/db';
import {
  CollabClientDocMessageType,
  CollabMessageType,
  CollabServerDocMessageType,
  rolesMap,
} from '@deeplib/misc';
import { bytesToBase64 } from '@stdlib/base64';
import { patchMultiple } from '@stdlib/db';
import { addDays, addMinutes, mainLogger } from '@stdlib/misc';
import { checkRedlockSignalAborted, usingLocks } from '@stdlib/redlock';
import { randomBytes } from 'crypto';
import { decoding, encoding } from 'lib0';

import { dataAbstraction, insertPageUpdate } from './data';
import type { CollabRoom } from './room';

const moduleLogger = mainLogger.sub('connection.ts');

// How long a connection trusts the permissions it read. Nothing tells a
// Durable Object that a session was invalidated or a role changed, so the
// connection asks the database again every few seconds. Changes to who may
// edit apply within this time, not instantly.
const PERMISSIONS_TTL_MS = 5000;

interface Permissions {
  readAt: number;
  sessionInvalidated: boolean;
  userPlan: string;
  pageGroupId: string;
  pageIsFree: boolean;
  role: string;
}

/**
 * One browser connected to a page. This is the protocol of the Node collab
 * server (`sockets.ts`, since removed: see git history), on a Cloudflare
 * WebSocket. The message formats must stay exactly the same: installed clients
 * speak them.
 */
export class CollabConnection {
  readonly sessionId?: string;

  userId?: string;

  private _permissions?: Permissions;

  private _setupPromise?: Promise<void>; // Necessary to delay message handling

  constructor(
    private readonly _room: CollabRoom,
    readonly socket: WebSocket,
    sessionId: string | undefined,
  ) {
    this.sessionId = sessionId;

    socket.addEventListener('message', async (event) => {
      try {
        await this._setupPromise;

        if (typeof event.data === 'string') {
          return;
        }

        await this._room.run(() =>
          this._handleMessage(event.data as ArrayBuffer),
        );
      } catch (error) {
        moduleLogger.error('Message handling error: %o', error);
      }
    });

    socket.addEventListener('close', () => this.destroy());
    socket.addEventListener('error', () => this.destroy());
  }

  send(message: Uint8Array) {
    try {
      this.socket.send(message);
    } catch {
      this.destroy();
    }
  }

  destroy() {
    this._room.removeConnection(this);

    try {
      this.socket.close(1011);
    } catch {
      // Already closed
    }
  }

  setup() {
    this._setupPromise = (async () => {
      try {
        await this._room.run(() => this._setup());
      } catch (error) {
        moduleLogger.error('Connection error: %o', error);

        this.destroy();

        throw error;
      }
    })();

    // A failed setup is reported above; messages of that connection are dropped
    this._setupPromise.catch(() => undefined);

    return this._setupPromise;
  }

  private async _setup() {
    // Check user permissions

    const pageId = this._room.pageId;

    const groupId = await dataAbstraction().hget('page', pageId, 'group-id');

    const groupIsPublic = await dataAbstraction().hget(
      'group',
      groupId!,
      'is-public',
    );

    if (this.sessionId != null) {
      const [userId, sessionInvalidated] = await Promise.all([
        dataAbstraction().hget('session', this.sessionId, 'user-id'),
        dataAbstraction().hget('session', this.sessionId, 'invalidated'),
      ]);

      this.userId = userId;

      if (this.userId == null || sessionInvalidated) {
        throw new Error('Invalid session.');
      }

      if (!groupIsPublic) {
        const groupMemberRole = await dataAbstraction().hget(
          'group-member',
          `${groupId}:${this.userId}`,
          'role',
        );

        if (groupMemberRole == null) {
          throw new Error('User is not a member of the group.');
        }
      }
    } else if (!groupIsPublic) {
      throw new Error('Unauthenticated users can only access public groups.');
    }

    // Join the room

    this._room.addConnection(this);

    await this._sendDocAllUpdatesUnmergedMessage();
    this._sendAwarenessSyncMessage();
  }

  private async _sendDocAllUpdatesUnmergedMessage() {
    const pageId = this._room.pageId;

    const [
      pageUpdates,

      userPlan,

      [nextSnapshotDate, nextSnapshotUpdateIndex, nextKeyRotationDate],
    ] = await Promise.all([
      // Every update is stored at once, so there is no Redis to read from
      getAllPageUpdates(pageId, undefined as any),

      dataAbstraction().hget('user', this.userId!, 'plan'),

      dataAbstraction().hmget('page', pageId, [
        'next-snapshot-date',
        'next-snapshot-update-index',

        'next-key-rotation-date',
      ]),
    ]);

    const encoder = encoding.createEncoder();

    // Write headers

    encoding.writeVarUint(encoder, CollabMessageType.DOC);
    encoding.writeVarUint(
      encoder,
      CollabServerDocMessageType.ALL_UPDATES_UNMERGED,
    );

    // Write page updates

    const pageUpdateIndex = pageUpdates.at(-1)?.[0] ?? 0;

    const createSnapshot =
      userPlan === 'pro' &&
      new Date() >= nextSnapshotDate &&
      pageUpdateIndex >= nextSnapshotUpdateIndex;

    if (createSnapshot) {
      void dataAbstraction().patch('page', pageId, {
        next_snapshot_date: addMinutes(new Date(), 15),
        next_snapshot_update_index: pageUpdateIndex + 200,
      });
    }

    encoding.writeVarUint(encoder, pageUpdateIndex);

    encoding.writeVarUint(encoder, pageUpdates.length);

    for (const pageUpdate of pageUpdates) {
      encoding.writeVarUint8Array(encoder, pageUpdate[1]);
    }

    // Write values for key rotation

    // Built apart, so that a failure can't leave half of it in the message
    let rotationValues: Uint8Array | undefined;

    if (new Date() >= nextKeyRotationDate) {
      try {
        rotationValues = await this._getKeyRotationValues();
      } catch (error) {
        moduleLogger.error('Page key rotation error: %o', error);
      }
    }

    const rotatePageKey = rotationValues != null;

    encoding.writeUint8(encoder, rotatePageKey ? 1 : 0);

    if (rotationValues != null) {
      encoding.writeUint8Array(encoder, rotationValues);
    }

    encoding.writeUint8(encoder, createSnapshot ? 1 : 0);

    // Write request ID

    if (rotatePageKey || createSnapshot) {
      const requestIdBytes = randomBytes(16);

      encoding.writeVarUint8Array(encoder, requestIdBytes);

      this._room.addPendingRequest(bytesToBase64(requestIdBytes));
    }

    // Send message

    this.send(encoding.toUint8Array(encoder));

    moduleLogger.info(
      `[page:${pageId}] Doc all updates unmerged message sent (${pageUpdateIndex})`,
    );
  }

  private async _getKeyRotationValues() {
    const pageId = this._room.pageId;

    let values: Uint8Array | undefined;

    await usingLocks(
      this._room.locker(),
      [[`page-lock:${pageId}`]],
      async (signals) => {
        const groupId = await dataAbstraction().hget(
          'page',
          pageId,
          'group-id',
        );

        await usingLocks(
          this._room.locker(),
          [[`group-lock:${groupId}`]],
          async (signals) => {
            // Recheck page key rotation, but within locks

            const nextKeyRotationDate = await dataAbstraction().hget(
              'page',
              pageId,
              'next-key-rotation-date',
            );

            checkRedlockSignalAborted(signals);

            if (new Date() < nextKeyRotationDate) {
              return;
            }

            await dataAbstraction().patch('page', pageId, {
              next_key_rotation_date: addDays(new Date(), 7),
            });

            const [
              pageEncryptedRelativeTitle,
              pageEncryptedAbsoluteTitle,
              pageSnapshots,
            ] = await Promise.all([
              dataAbstraction().hget(
                'page',
                pageId,
                'encrypted-relative-title',
              ),

              dataAbstraction().hget(
                'page',
                pageId,
                'encrypted-absolute-title',
              ),

              PageSnapshotModel.query()
                .where('page_id', pageId)
                .whereNotNull('encrypted_symmetric_key')
                .select('id', 'encrypted_symmetric_key'),
            ]);

            const encoder = encoding.createEncoder();

            encoding.writeVarUint8Array(encoder, pageEncryptedRelativeTitle);
            encoding.writeVarUint8Array(encoder, pageEncryptedAbsoluteTitle);

            encoding.writeVarUint(encoder, pageSnapshots.length);

            for (const pageSnapshot of pageSnapshots) {
              encoding.writeVarString(encoder, pageSnapshot.id);
              encoding.writeVarUint8Array(
                encoder,
                pageSnapshot.encrypted_symmetric_key,
              );
            }

            values = encoding.toUint8Array(encoder);
          },

          signals,
        );
      },
    );

    return values;
  }

  private _createDocSingleUpdateMessage(encryptedData: Uint8Array) {
    const encoder = encoding.createEncoder();

    encoding.writeVarUint(encoder, CollabMessageType.DOC);
    encoding.writeVarUint(encoder, CollabServerDocMessageType.SINGLE_UPDATE);

    encoding.writeVarUint8Array(encoder, encryptedData);

    return encoding.toUint8Array(encoder);
  }

  private _sendDocSingleUpdateAckMessage(updateId: number) {
    const encoder = encoding.createEncoder();

    encoding.writeVarUint(encoder, CollabMessageType.DOC);
    encoding.writeVarUint(
      encoder,
      CollabServerDocMessageType.SINGLE_UPDATE_ACK,
    );

    encoding.writeVarUint(encoder, updateId);

    this.send(encoding.toUint8Array(encoder));
  }

  private _sendAwarenessSyncMessage() {
    const encoder = encoding.createEncoder();

    encoding.writeVarUint(encoder, CollabMessageType.AWARENESS);

    const awarenessUpdates = this._room.awareness.list();

    encoding.writeVarUint(encoder, awarenessUpdates.length);

    for (const awarenessUpdate of awarenessUpdates) {
      encoding.writeVarUint8Array(encoder, awarenessUpdate);
    }

    this.send(encoding.toUint8Array(encoder));

    moduleLogger.info(
      `[page:${this._room.pageId}] Awareness synchronization message sent`,
    );
  }

  private async _getPermissions() {
    if (
      this._permissions != null &&
      Date.now() - this._permissions.readAt < PERMISSIONS_TTL_MS
    ) {
      return this._permissions;
    }

    const pageId = this._room.pageId;

    const [sessionInvalidated, userPlan, pageGroupId, pageIsFree] =
      await Promise.all([
        dataAbstraction().hget('session', this.sessionId!, 'invalidated'),
        dataAbstraction().hget('user', this.userId!, 'plan'),
        dataAbstraction().hget('page', pageId, 'group-id'),
        dataAbstraction().hget('page', pageId, 'free'),
      ]);

    const role = await dataAbstraction().hget(
      'group-member',
      `${pageGroupId}:${this.userId}`,
      'role',
    );

    return (this._permissions = {
      readAt: Date.now(),
      sessionInvalidated: !!sessionInvalidated,
      userPlan,
      pageGroupId,
      pageIsFree: !!pageIsFree,
      role,
    });
  }

  private async _handleMessage(messageBuffer: ArrayBuffer) {
    // Visitors who are not signed in only read
    if (this.sessionId == null || this.userId == null) {
      return;
    }

    const permissions = await this._getPermissions();

    // Check if session is invalidated

    if (permissions.sessionInvalidated) {
      this.destroy();

      return;
    }

    // Check if has permission to edit

    if (
      !rolesMap()[permissions.role]?.permissions.editGroupPages ||
      (permissions.userPlan !== 'pro' && !permissions.pageIsFree)
    ) {
      moduleLogger.info('Ignored message from unauthorized user');
      return;
    }

    const message = new Uint8Array(messageBuffer);

    const decoder = decoding.createDecoder(message);

    const messageType = decoding.readVarUint(decoder);

    moduleLogger.info(
      `[page:${this._room.pageId}] Message of type ${messageType} (${message.length} bytes)`,
    );

    switch (messageType) {
      case CollabMessageType.AWARENESS:
        this._handleAwarenessMessage(decoder, message);
        break;
      case CollabMessageType.DOC:
        await this._handleDocMessage(decoder);
        break;
      default:
        throw new Error('Unknown message type');
    }
  }

  private _handleAwarenessMessage(
    decoder: decoding.Decoder,
    message: Uint8Array,
  ) {
    const numUpdates = decoding.readVarUint(decoder);

    const updates: Uint8Array[] = [];

    for (let i = 0; i < numUpdates; i++) {
      updates.push(decoding.readVarUint8Array(decoder));
    }

    this._room.awareness.add(updates);

    this._room.broadcastExcept(message, this);

    moduleLogger.info(`[page:${this._room.pageId}] Awareness message received`);
  }

  private async _handleDocMessage(decoder: decoding.Decoder) {
    const messageType = decoding.readVarUint(decoder);

    switch (messageType) {
      case CollabClientDocMessageType.ALL_UPDATES_UNMERGED_RESPONSE:
        await this._handleDocAllUpdatesUnmergedResponseMessage(decoder);
        break;
      case CollabClientDocMessageType.SINGLE_UPDATE:
        await this._handleDocSingleUpdateMessage(decoder);
        break;
      default:
        throw new Error('Unknown sync message type');
    }
  }

  private async _handleDocAllUpdatesUnmergedResponseMessage(
    decoder: decoding.Decoder,
  ) {
    const pageId = this._room.pageId;

    // Check if there's a pending request

    const requestIdBytes = decoding.readVarUint8Array(decoder);

    if (!this._room.takePendingRequest(bytesToBase64(requestIdBytes))) {
      moduleLogger.info(`[page:${pageId}] Response to an unknown request`);

      return;
    }

    moduleLogger.info(`[page:${pageId}] Doc all updates response received`);

    await usingLocks(
      this._room.locker(),
      [[`page-lock:${pageId}`]],
      async (signals) => {
        const groupId = await dataAbstraction().hget(
          'page',
          pageId,
          'group-id',
        );

        await usingLocks(
          this._room.locker(),
          [[`group-lock:${groupId}`]],
          async (signals) => {
            await dataAbstraction().transaction(async (dtrx) => {
              // Rotate page key

              const rotatePageKey = decoding.readUint8(decoder) === 1;

              if (rotatePageKey) {
                const encryptedPageKeyring =
                  decoding.readVarUint8Array(decoder);

                const encryptedPageRelativeTitle =
                  decoding.readVarUint8Array(decoder);
                const encryptedPageAbsoluteTitle =
                  decoding.readVarUint8Array(decoder);

                const encryptedSnapshotSymmetricKeys = new Map<
                  string,
                  Uint8Array
                >();

                // The count must be read only once
                const numSnapshotKeys = decoding.readVarUint(decoder);

                for (let i = 0; i < numSnapshotKeys; ++i) {
                  const snapshotId = decoding.readVarString(decoder);
                  const encryptedSymmetricKey =
                    decoding.readVarUint8Array(decoder);

                  encryptedSnapshotSymmetricKeys.set(
                    snapshotId,
                    encryptedSymmetricKey,
                  );
                }

                await dataAbstraction().patch(
                  'page',
                  pageId,
                  {
                    encrypted_symmetric_keyring: encryptedPageKeyring,

                    encrypted_relative_title: encryptedPageRelativeTitle,
                    encrypted_absolute_title: encryptedPageAbsoluteTitle,
                  },
                  { dtrx },
                );

                await patchMultiple(
                  'page_snapshots',

                  ['id', 'encrypted_symmetric_key'],
                  ['char(21)', 'bytea'],
                  Array.from(encryptedSnapshotSymmetricKeys.entries()),

                  'page_snapshots.id = values.id',
                  'encrypted_symmetric_key = values.encrypted_symmetric_key',

                  { trx: dtrx.trx },
                );
              }

              // Read encrypted update

              const updateIndex = decoding.readVarUint(decoder);
              const encryptedUpdate = decoding.readVarUint8Array(decoder);

              // Create snapshot

              const createSnapshot = decoding.readUint8(decoder) === 1;

              if (createSnapshot) {
                const snapshotEncryptedSymmetricKey =
                  decoding.readVarUint8Array(decoder);
                const snapshotEncryptedData =
                  decoding.readVarUint8Array(decoder);

                await insertPageSnapshot({
                  dataAbstraction: dataAbstraction(),
                  pageId,
                  authorId: this.userId!,
                  encryptedSymmetricKey: snapshotEncryptedSymmetricKey,
                  encryptedData: snapshotEncryptedData,
                  type: 'periodic',
                  dtrx,
                });
              }

              // Delete old unmerged updates

              await PageUpdateModel.query(dtrx.trx)
                .delete()
                .where('page_id', pageId)
                .andWhere('index', '<=', updateIndex);

              // Insert encrypted update in the database

              await PageUpdateModel.query(dtrx.trx)
                .insert({
                  page_id: pageId,
                  index: updateIndex,
                  encrypted_data: encryptedUpdate,
                })
                .onConflict(['page_id', 'index'])
                .ignore();

              checkRedlockSignalAborted(signals);

              moduleLogger.info(
                `[page:${pageId}] Doc all updates merged message handled`,
              );
            });
          },
          signals,
        );
      },
    );
  }

  private async _handleDocSingleUpdateMessage(decoder: decoding.Decoder) {
    const pageId = this._room.pageId;

    // Read values

    const updateId = decoding.readVarUint(decoder);
    const encryptedData = decoding.readVarUint8Array(decoder);

    // Store the update under the next index

    const updateIndex = await insertPageUpdate(pageId, encryptedData);

    // Publish update

    this._room.broadcastExcept(
      this._createDocSingleUpdateMessage(encryptedData),
      this,
    );

    // Respond with ACK message

    this._sendDocSingleUpdateAckMessage(updateId);

    moduleLogger.info(
      `[page:${pageId}] Doc single update message handled (index: ${updateIndex}, size: ${encryptedData.length})`,
    );

    // Send merge updates message periodically

    if (updateIndex % 100 === 0) {
      await this._sendDocAllUpdatesUnmergedMessage();
    }
  }
}
