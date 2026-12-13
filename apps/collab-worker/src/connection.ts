import {
  getPageUpdates,
  insertPageSnapshot,
  updatePageSnapshots,
} from '@deeplib/data';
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
import { TokenBucket } from '@deeplib/workers/token-bucket';
import { bytesToBase64 } from '@stdlib/base64';
import { checkLockSignals, usingLocks } from '@stdlib/locks';
import {
  addDays,
  addMinutes,
  equalUint8Arrays,
  mainLogger,
} from '@stdlib/misc';
import { randomBytes } from 'crypto';

import type { PageAccess } from './data';
import { getPageAccess, insertPageUpdate } from './data';
import type { CollabRoom } from './room';

const moduleLogger = mainLogger.sub('connection.ts');

/** How long whoever was asked for a new key or a snapshot has to answer */
export const ASK_AGAIN_MINUTES = 5;

// How long a connection trusts the permissions it read. Nothing tells a
// Durable Object that a session was invalidated or a role changed, so the
// connection asks the database again every few seconds. Changes to who may
// edit apply within this time, not instantly.
const PERMISSIONS_TTL_MS = 5000;

// A browser is asked to merge the stored updates once this many have piled up,
// or this many bytes on top of the first (the last merge)
const MERGE_AFTER_UPDATES = 100;
const MERGE_AFTER_BYTES = 1024 * 1024;

function isMergeDue(pageUpdates: [number, Uint8Array][]) {
  return (
    pageUpdates.length >= MERGE_AFTER_UPDATES ||
    pageUpdates.slice(1).reduce((total, [, data]) => total + data.length, 0) >=
      MERGE_AFTER_BYTES
  );
}

/** Whether what someone with this access sends is stored */
function canWrite(access: PageAccess) {
  return (
    !access.sessionInvalidated &&
    !!rolesMap()[access.role ?? '']?.permissions.editGroupPages &&
    (access.userPlan === 'pro' || access.pageIsFree)
  );
}

interface Permissions {
  readAt: number;
  access: Promise<PageAccess>;
}

/** Why someone with this access may not read the page; undefined if they may */
function readRefusal(access: PageAccess, signedIn: boolean) {
  if (access.pageGroupId == null) {
    return 'The page does not exist.';
  }

  if (signedIn) {
    if (access.userId == null || access.sessionInvalidated) {
      return 'Invalid session.';
    }

    if (!access.groupIsPublic && access.role == null) {
      return 'User is not a member of the group.';
    }
  } else if (!access.groupIsPublic) {
    return 'Unauthenticated users can only access public groups.';
  }

  return undefined;
}

/**
 * One browser connected to a page. This is the protocol of the Node collab
 * server (`sockets.ts`, since removed: see git history), on a Cloudflare
 * WebSocket. The message formats must stay exactly the same: installed clients
 * speak them.
 */
export class CollabConnection {
  readonly sessionId?: string;

  // Far above what editing sends, even all that was typed while offline: they
  // stop a connection that only floods the database
  private readonly _messages = new TokenBucket(20_000, 200);
  private readonly _bytes = new TokenBucket(256 * 1024 * 1024, 2 * 1024 * 1024);

  userId?: string;

  private _permissions?: Permissions;

  private _setupPromise?: Promise<void>; // Necessary to delay message handling

  constructor(
    private readonly _room: CollabRoom,
    readonly socket: WebSocket,
    readonly pageId: string,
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

        // The message was not stored. Only a new connection makes the browser
        // send what was never acknowledged
        this.destroy();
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

    const access = await getPageAccess(this.pageId, this.sessionId);
    const refusal = readRefusal(access, this.sessionId != null);

    if (refusal != null) {
      throw new Error(refusal);
    }

    if (this.sessionId != null) {
      this.userId = access.userId;
    }

    // Join the room

    this._room.addConnection(this);

    await this._sendDocAllUpdatesUnmergedMessage(access);
    this._sendAwarenessSyncMessage();
  }

  /**
   * Sends the stored updates, and asks for them back merged (and for a new key
   * or a snapshot) when one of these is due. Only someone whose answer would be
   * stored is asked. `onlyIfAsking` is for a connection that has them already.
   */
  private async _sendDocAllUpdatesUnmergedMessage(
    access: PageAccess,
    { onlyIfAsking = false } = {},
  ) {
    const pageId = this.pageId;
    const isWriter = this.userId != null && canWrite(access);

    const [
      pageUpdates,

      [
        nextSnapshotDate,
        nextSnapshotUpdateIndex,
        nextKeyRotationDate,
        pageKeyring,
      ],
    ] = await Promise.all([
      getPageUpdates(pageId),

      this._room.dataAbstraction.hmget('page', pageId, [
        'next-snapshot-date',
        'next-snapshot-update-index',

        'next-key-rotation-date',

        'encrypted-symmetric-keyring',
      ]),
    ]);

    // Write page updates

    const pageUpdateIndex = pageUpdates.at(-1)?.[0] ?? 0;

    const createSnapshot =
      isWriter &&
      access.userPlan === 'pro' &&
      new Date() >= nextSnapshotDate &&
      pageUpdateIndex >= nextSnapshotUpdateIndex;

    if (createSnapshot) {
      // Not asked of others meanwhile. The next one is set when it is stored
      await this._room.dataAbstraction.patch('page', pageId, {
        next_snapshot_date: addMinutes(new Date(), ASK_AGAIN_MINUTES),
      });
    }

    // Write values for key rotation

    // Built apart, so that a failure can't leave half of it in the message
    let rotationValues: Uint8Array | undefined;

    if (isWriter && new Date() >= nextKeyRotationDate) {
      try {
        rotationValues = await this._getKeyRotationValues();
      } catch (error) {
        moduleLogger.error('Page key rotation error: %o', error);
      }
    }

    const rotatePageKey = rotationValues != null;

    // Write request ID

    let requestIdBytes: Uint8Array | undefined;

    // A browser reads the id of a request that asks for neither of the others
    // only if it also refuses to merge what it cannot read in full
    if (
      rotatePageKey ||
      createSnapshot ||
      (isWriter && isMergeDue(pageUpdates))
    ) {
      requestIdBytes = randomBytes(16);

      this._room.addPendingRequest(bytesToBase64(requestIdBytes), {
        updateIndex: pageUpdateIndex,
        pageKeyring,
        rotation: rotatePageKey,
        snapshot: createSnapshot,
      });
    }

    if (onlyIfAsking && requestIdBytes == null) {
      return;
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
    const pageId = this.pageId;

    let values: Uint8Array | undefined;

    await usingLocks(
      this._room.locker(),
      [`page-lock:${pageId}`],
      async (signals) => {
        const groupId = await this._room.dataAbstraction.hget(
          'page',
          pageId,
          'group-id',
        );

        await usingLocks(
          this._room.locker(),
          [`group-lock:${groupId}`],
          async (signals) => {
            // Recheck page key rotation, but within locks

            const nextKeyRotationDate = await this._room.dataAbstraction.hget(
              'page',
              pageId,
              'next-key-rotation-date',
            );

            checkLockSignals(signals);

            if (new Date() < nextKeyRotationDate) {
              return;
            }

            // A lease, so that one browser is asked at a time: one that does
            // not answer must not put the rotation off for a week
            await this._room.dataAbstraction.patch('page', pageId, {
              next_key_rotation_date: addMinutes(new Date(), ASK_AGAIN_MINUTES),
            });

            const [
              pageEncryptedRelativeTitle,
              pageEncryptedAbsoluteTitle,
              pageSnapshots,
            ] = await Promise.all([
              this._room.dataAbstraction.hget(
                'page',
                pageId,
                'encrypted-relative-title',
              ),

              this._room.dataAbstraction.hget(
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
      `[page:${this.pageId}] Awareness synchronization message sent`,
    );
  }

  private _getPermissions() {
    if (
      this._permissions != null &&
      Date.now() - this._permissions.readAt < PERMISSIONS_TTL_MS
    ) {
      return this._permissions.access;
    }

    // Kept while on its way, so that what asks meanwhile waits for it too
    this._permissions = {
      readAt: Date.now(),
      access: getPageAccess(this.pageId, this.sessionId),
    };

    return this._permissions.access;
  }

  /**
   * Sends what happens on the page, to someone who may still read it. Nothing
   * tells a room that a member was removed, so it is asked here.
   */
  async deliver(message: Uint8Array) {
    try {
      const access = await this._getPermissions();

      if (readRefusal(access, this.sessionId != null) == null) {
        this.send(message);

        return;
      }
    } catch (error) {
      moduleLogger.error('Permission check failed: %o', error);
    }

    this.destroy();
  }

  private async _handleMessage(messageBuffer: ArrayBuffer) {
    // Visitors who are not signed in only read
    const userId = this.userId;

    if (this.sessionId == null || userId == null) {
      return;
    }

    if (!this._messages.take() || !this._bytes.take(messageBuffer.byteLength)) {
      moduleLogger.warn(`[page:${this.pageId}] Too much from one connection`);

      this.destroy();

      return;
    }

    const permissions = await this._getPermissions();

    // Check if session is invalidated

    if (permissions.sessionInvalidated) {
      this.destroy();

      return;
    }

    // Check if has permission to edit

    if (!canWrite(permissions)) {
      moduleLogger.info('Ignored message from unauthorized user');
      return;
    }

    const bytes = new Uint8Array(messageBuffer);

    let message: ReturnType<typeof decodeClientMessage>;

    try {
      message = decodeClientMessage(bytes);
    } catch (error) {
      // Sending it again would not make it readable: the connection stays
      moduleLogger.error('Unreadable message: %o', error);

      return;
    }

    moduleLogger.info(
      `[page:${this.pageId}] Message of type ${message.type} (${bytes.length} bytes)`,
    );

    switch (message.type) {
      case CollabMessageType.AWARENESS:
        this._room.awareness.add(message.updates);

        // Peers get the bytes as received
        this._room.broadcastExcept(bytes, this);

        moduleLogger.info(`[page:${this.pageId}] Awareness message received`);
        break;
      case CollabMessageType.DOC:
        await this._handleDocMessage(message.doc, userId);
        break;
    }
  }

  private async _handleDocMessage(message: ClientDocMessage, userId: string) {
    switch (message.type) {
      case CollabClientDocMessageType.ALL_UPDATES_UNMERGED_RESPONSE:
        await this._handleDocAllUpdatesUnmergedResponseMessage(message, userId);
        break;
      case CollabClientDocMessageType.SINGLE_UPDATE:
        await this._handleDocSingleUpdateMessage(message);
        break;
    }
  }

  private async _handleDocAllUpdatesUnmergedResponseMessage(
    response: AllUpdatesUnmergedResponse,
    userId: string,
  ) {
    const pageId = this.pageId;

    // Check if there's a pending request

    const request = this._room.takePendingRequest(
      bytesToBase64(response.requestId),
    );

    if (request == null) {
      moduleLogger.info(`[page:${pageId}] Response to an unknown request`);

      return;
    }

    // The answer deletes updates and may replace the page key: only as asked
    if (
      response.updateIndex !== request.updateIndex ||
      (response.rotation != null && !request.rotation) ||
      (response.snapshot != null && !request.snapshot)
    ) {
      moduleLogger.warn(`[page:${pageId}] Response to something else`);

      return;
    }

    moduleLogger.info(`[page:${pageId}] Doc all updates response received`);

    await usingLocks(
      this._room.locker(),
      [`page-lock:${pageId}`],
      async (signals) => {
        const groupId = await this._room.dataAbstraction.hget(
          'page',
          pageId,
          'group-id',
        );

        await usingLocks(
          this._room.locker(),
          [`group-lock:${groupId}`],
          async () => {
            await this._room.dataAbstraction.transaction(async (dtrx) => {
              // A move or a rotation of the group's keys since the request
              // replaces the page's keyring: what the browser made then would
              // overwrite the new data, or be locked with the old group key
              const pageKeyring = await this._room.dataAbstraction.hget(
                'page',
                pageId,
                'encrypted-symmetric-keyring',
                { dtrx },
              );

              if (!equalUint8Arrays(pageKeyring, request.pageKeyring)) {
                moduleLogger.info(`[page:${pageId}] The page key changed`);

                return;
              }

              // Rotate page key

              if (response.rotation != null) {
                await this._room.dataAbstraction.patch(
                  'page',
                  pageId,
                  {
                    encrypted_symmetric_keyring:
                      response.rotation.encryptedKeyring,

                    encrypted_relative_title:
                      response.rotation.encryptedRelativeTitle,
                    encrypted_absolute_title:
                      response.rotation.encryptedAbsoluteTitle,

                    next_key_rotation_date: addDays(new Date(), 7),
                  },
                  { dtrx },
                );

                await updatePageSnapshots({
                  pageId,
                  snapshots: Array.from(
                    response.rotation.encryptedSnapshotSymmetricKeys,
                    ([id, encryptedSymmetricKey]) => [
                      id,
                      { encryptedSymmetricKey },
                    ],
                  ),
                  dtrx,
                });
              }

              // Create snapshot

              if (response.snapshot != null) {
                await insertPageSnapshot({
                  dataAbstraction: this._room.dataAbstraction,
                  pageId,
                  authorId: userId,
                  encryptedSymmetricKey:
                    response.snapshot.encryptedSymmetricKey,
                  encryptedData: response.snapshot.encryptedData,
                  type: 'periodic',
                  dtrx,
                });

                await this._room.dataAbstraction.patch(
                  'page',
                  pageId,
                  {
                    next_snapshot_date: addMinutes(new Date(), 15),
                    next_snapshot_update_index: response.updateIndex + 200,
                  },
                  { dtrx },
                );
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
    const pageId = this.pageId;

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

    // A long editing session piles up updates without anyone joining

    if (updateIndex % MERGE_AFTER_UPDATES === 0) {
      await this._sendDocAllUpdatesUnmergedMessage(
        await this._getPermissions(),
        { onlyIfAsking: true },
      );
    }
  }
}
