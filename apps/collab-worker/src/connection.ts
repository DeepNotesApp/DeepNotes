import { getStoredPageUpdates, insertPageSnapshot } from '@deeplib/data';
import { PageSnapshotModel, PageUpdateModel } from '@deeplib/db';
import {
  type AllUpdatesUnmergedResponse,
  type ClientDocMessage,
  CollabClientDocMessageType,
  CollabMessageType,
  decodeClientMessage,
  encodeAllUpdatesUnmergedMessage,
  encodeAwarenessMessage,
  encodeKeyRotationValues,
  encodeSingleUpdateAckMessage,
  encodeSingleUpdateMessage,
  rolesMap,
} from '@deeplib/misc';
import { bytesToBase64 } from '@stdlib/base64';
import { patchMultiple } from '@stdlib/db';
import { addDays, addMinutes, mainLogger, required } from '@stdlib/misc';
import { checkRedlockSignalAborted, usingLocks } from '@stdlib/redlock';
import { randomBytes } from 'crypto';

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

    if (groupId == null) {
      throw new Error('The page does not exist.');
    }

    const groupIsPublic = await dataAbstraction().hget(
      'group',
      groupId,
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
      getStoredPageUpdates(pageId),

      // Only a signed-in user has a plan; a visitor of a public page has none
      this.userId == null
        ? undefined
        : dataAbstraction().hget('user', this.userId, 'plan'),

      dataAbstraction().hmget('page', pageId, [
        'next-snapshot-date',
        'next-snapshot-update-index',

        'next-key-rotation-date',
      ]),
    ]);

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

    // Write request ID

    let requestIdBytes: Uint8Array | undefined;

    if (rotatePageKey || createSnapshot) {
      requestIdBytes = randomBytes(16);

      this._room.addPendingRequest(bytesToBase64(requestIdBytes));
    }

    // Send message

    this.send(
      encodeAllUpdatesUnmergedMessage({
        updateIndex: pageUpdateIndex,
        updates: pageUpdates.map((pageUpdate) => pageUpdate[1]),
        rotationValues,
        createSnapshot,
        requestId: requestIdBytes,
      }),
    );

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

            values = encodeKeyRotationValues({
              encryptedRelativeTitle: pageEncryptedRelativeTitle,
              encryptedAbsoluteTitle: pageEncryptedAbsoluteTitle,
              snapshotKeys: pageSnapshots.map((pageSnapshot) => ({
                id: pageSnapshot.id,
                encryptedSymmetricKey: pageSnapshot.encrypted_symmetric_key,
              })),
            });
          },

          signals,
        );
      },
    );

    return values;
  }

  private _sendAwarenessSyncMessage() {
    this.send(encodeAwarenessMessage(this._room.awareness.list()));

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
        this.sessionId == null
          ? undefined
          : dataAbstraction().hget('session', this.sessionId, 'invalidated'),
        // Only a signed-in user has a plan; a visitor of a public page has none
        this.userId == null
          ? undefined
          : dataAbstraction().hget('user', this.userId, 'plan'),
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

    const bytes = new Uint8Array(messageBuffer);

    const message = decodeClientMessage(bytes);

    moduleLogger.info(
      `[page:${this._room.pageId}] Message of type ${message.type} (${bytes.length} bytes)`,
    );

    switch (message.type) {
      case CollabMessageType.AWARENESS:
        this._room.awareness.add(message.updates);

        // Peers get the bytes as received
        this._room.broadcastExcept(bytes, this);

        moduleLogger.info(
          `[page:${this._room.pageId}] Awareness message received`,
        );
        break;
      case CollabMessageType.DOC:
        await this._handleDocMessage(message.doc);
        break;
    }
  }

  private async _handleDocMessage(message: ClientDocMessage) {
    switch (message.type) {
      case CollabClientDocMessageType.ALL_UPDATES_UNMERGED_RESPONSE:
        await this._handleDocAllUpdatesUnmergedResponseMessage(message);
        break;
      case CollabClientDocMessageType.SINGLE_UPDATE:
        await this._handleDocSingleUpdateMessage(message);
        break;
    }
  }

  private async _handleDocAllUpdatesUnmergedResponseMessage(
    response: AllUpdatesUnmergedResponse,
  ) {
    const pageId = this._room.pageId;

    // Check if there's a pending request

    if (!this._room.takePendingRequest(bytesToBase64(response.requestId))) {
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

              if (response.rotation != null) {
                await dataAbstraction().patch(
                  'page',
                  pageId,
                  {
                    encrypted_symmetric_keyring:
                      response.rotation.encryptedKeyring,

                    encrypted_relative_title:
                      response.rotation.encryptedRelativeTitle,
                    encrypted_absolute_title:
                      response.rotation.encryptedAbsoluteTitle,
                  },
                  { dtrx },
                );

                await patchMultiple(
                  'page_snapshots',

                  ['id', 'encrypted_symmetric_key'],
                  ['char(21)', 'bytea'],
                  Array.from(
                    response.rotation.encryptedSnapshotSymmetricKeys.entries(),
                  ),

                  'page_snapshots.id = values.id',
                  'encrypted_symmetric_key = values.encrypted_symmetric_key',

                  { trx: dtrx.trx },
                );
              }

              // Create snapshot

              if (response.snapshot != null) {
                await insertPageSnapshot({
                  dataAbstraction: dataAbstraction(),
                  pageId,
                  authorId: required(this.userId, 'the user saving a snapshot'),
                  encryptedSymmetricKey:
                    response.snapshot.encryptedSymmetricKey,
                  encryptedData: response.snapshot.encryptedData,
                  type: 'periodic',
                  dtrx,
                });
              }

              // Delete old unmerged updates

              await PageUpdateModel.query(dtrx.trx)
                .delete()
                .where('page_id', pageId)
                .andWhere('index', '<=', response.updateIndex);

              // Insert encrypted update in the database

              await PageUpdateModel.query(dtrx.trx)
                .insert({
                  page_id: pageId,
                  index: response.updateIndex,
                  encrypted_data: response.encryptedUpdate,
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

  private async _handleDocSingleUpdateMessage(
    message: Extract<
      ClientDocMessage,
      { type: CollabClientDocMessageType.SINGLE_UPDATE }
    >,
  ) {
    const pageId = this._room.pageId;

    const { updateId, encryptedData } = message;

    // Store the update under the next index

    const updateIndex = await insertPageUpdate(pageId, encryptedData);

    // Publish update

    this._room.broadcastExcept(encodeSingleUpdateMessage(encryptedData), this);

    // Respond with ACK message

    this.send(encodeSingleUpdateAckMessage(updateId));

    moduleLogger.info(
      `[page:${pageId}] Doc single update message handled (index: ${updateIndex}, size: ${encryptedData.length})`,
    );

    // Send merge updates message periodically

    if (updateIndex % 100 === 0) {
      await this._sendDocAllUpdatesUnmergedMessage();
    }
  }
}
