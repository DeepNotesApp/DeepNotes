import type { ServerDocMessage } from '@deeplib/misc';
import {
  CollabMessageType,
  CollabServerDocMessageType,
  decodeServerMessage,
  encodeAllUpdatesUnmergedResponseMessage,
  encodeAwarenessMessage,
  encodeNextUpdatesMessage,
  encodeSingleUpdateFromClientMessage,
} from '@deeplib/misc';
import type { SymmetricKeyring } from '@stdlib/crypto';
import { ClientSocket } from '@stdlib/misc';
import { Resolvable } from '@stdlib/misc';
import { Y } from '@syncedstore/core';
import { once, throttle } from 'lodash';
import { nanoid } from 'nanoid';
import {
  groupContentKeyrings,
  pageGroupIds,
  pageKeyrings,
} from 'src/core/computed/graph';
import {
  createSnapshot,
  decryptAwareness,
  decryptDocUpdate,
  encryptAwareness,
  encryptDocUpdate,
  rotatePageKey,
} from 'src/core/page-crypto';
import { mainLogger } from 'src/shared/utils/logger';
import { reportError } from 'src/shared/utils/report-error';
import { createUnloadGuard } from 'src/shared/utils/unload-guard';
import { reactive } from 'vue';
import * as awarenessProtocol from 'y-protocols/awareness';

import type { CollabPage, PageCollab } from './collab';
import type { PendingEdits } from './pending-edits';
import type { IAwarenessChanges } from './presence';

// The server's runtime refuses a larger message and drops the connection, which
// would bring the same request again on the next one
export const MAX_ANSWER_BYTES = 32 * 1024 * 1024 - 1024;

// A live update that cannot be read was made with a key that is not here yet
// (it was just rotated): everything is asked for again, a little later
export const RESYNC_DELAY_MS = 3000;
export const RESYNC_MIN_INTERVAL_MS = 60_000;

// One update per message, encrypted, has to stay under what the server takes
export const MAX_UPDATE_BYTES = MAX_ANSWER_BYTES;

/** What of the page's changes has reached the server. */
export interface SaveState {
  connected: boolean;
  /** Something changed here that the server has not confirmed. */
  unsaved: boolean;
  /** A change is too large for the server to ever take. */
  tooLarge: boolean;
}

export const PageWebsocket = once(
  () =>
    class extends ClientSocket() {
      private readonly _logger;

      readonly page: CollabPage;
      readonly collab: PageCollab;

      readonly doc;
      readonly awareness;

      private readonly _updateBuffer: Uint8Array[] = [];

      private _updateId = 0;
      private _unackedUpdates = new Map<number, Uint8Array>();

      private _localAwarenessEnabled = false;

      readonly saveState: SaveState = reactive({
        connected: false,
        unsaved: false,
        tooLarge: false,
      });
      private readonly _unloadGuard = createUnloadGuard();

      /** Where unacknowledged changes are kept, and whose they are. */
      private readonly _kept?: { edits: PendingEdits; owner: string };
      /** The stored copy of each unacknowledged update, once it is written. */
      private readonly _copies = new Map<number, Promise<string | undefined>>();
      private _restored = false;

      /** Resolves once the page's stored content has been applied. */
      readonly synced = new Resolvable();

      /** Messages waiting for the page's key, handled in order. */
      private _waiting?: Promise<void>;
      private _resyncTimer?: ReturnType<typeof setTimeout>;
      private _lastResync = -Infinity;

      /** Stored updates that could not be read, of parts received so far. */
      private _skippedInParts = 0;

      /** The server holds changes of this page that could not be read here. */
      incomplete = false;

      private readonly _notifyError: (message: string) => void;

      constructor(input: {
        collab: PageCollab;
        beforeConnect?: () => Promise<boolean>;
        notifyError: (message: string) => void;
        /** Absent: unacknowledged changes are held in memory only. */
        pendingEdits?: PendingEdits;
        userId?: string;
      }) {
        // `parts`: a log too large for one message may come in several
        super(
          `${process.env.COLLAB_SERVER_URL}/page:${input.collab.page.id}?parts=1`,
          input.beforeConnect,
        );

        this._notifyError = input.notifyError;

        if (input.pendingEdits != null && input.userId) {
          this._kept = { edits: input.pendingEdits, owner: input.userId };
        }
        this.page = input.collab.page;
        this.collab = input.collab;

        this.doc = input.collab.doc;
        this.awareness = input.collab.presence.awareness;

        this._logger = mainLogger.sub('Websocket').sub(this.page.id);
      }

      override onOpen() {
        this.saveState.connected = true;
        this._skippedInParts = 0;

        // Each as it was: merged into one, a long time offline could make a
        // message too large to ever be taken
        for (const [updateId, update] of this._unackedUpdates) {
          this._sendUpdate(updateId, update);
        }

        this._sendDocSingleUpdateMessageImmediate();

        if (this._localAwarenessEnabled) {
          this._sendAwarenessMessageImmediate();
        }
      }

      override onSocketLost() {
        this.saveState.connected = false;
      }

      private _updateSaveState() {
        this.saveState.unsaved =
          this._updateBuffer.length > 0 ||
          this._unackedUpdates.size > 0 ||
          this.saveState.tooLarge;

        this._unloadGuard.set(this.saveState.unsaved);
      }

      override onMessage(data: ArrayBuffer) {
        this._handleMessage(new Uint8Array(data));
      }

      /** While not connected, what it sends waits for the connection. */
      enableLocalAwareness() {
        if (this._localAwarenessEnabled) {
          return;
        }

        this._localAwarenessEnabled = true;

        this._logger.info('Enable local awareness');

        // Recover local awareness state

        this.collab.presence.restoreLocalState();

        // Send awareness message

        this._sendAwarenessMessageImmediate();

        // Setup update listener

        this.awareness.on('update', this._handleAwarenessUpdate);

        // Setup unload listener

        // Not `beforeunload`: the user may answer that they are staying
        if (typeof window !== 'undefined') {
          window.addEventListener('pagehide', this.disableLocalAwareness);
        }
      }
      disableLocalAwareness = () => {
        if (!this._localAwarenessEnabled) {
          return;
        }

        this._localAwarenessEnabled = false;

        this._logger.info('Disable local awareness');

        // Clear unload listener

        if (typeof window !== 'undefined') {
          window.removeEventListener('pagehide', this.disableLocalAwareness);
        }

        // Clear update listener

        this.awareness.off('update', this._handleAwarenessUpdate);

        // Send awareness state removal

        awarenessProtocol.removeAwarenessStates(
          this.awareness,
          [this.doc.clientID],
          null,
        );

        this._sendAwarenessMessageImmediate();
      };

      /** The page's keyring, once it is known; nothing is sent or read before. */
      private _pageKeyring(): SymmetricKeyring | undefined {
        const groupId = this.page.groupId;

        return groupId == null
          ? undefined
          : pageKeyrings()(`${groupId}:${this.page.id}`).get();
      }

      // Document update handling

      private _handleDocUpdate = (update: Uint8Array, origin: unknown) => {
        if (origin === this) {
          return;
        }

        this._updateBuffer.push(update);
        this._updateSaveState();

        this._sendDocSingleUpdateMessageThrottled();
      };

      private _sendDocSingleUpdateMessageImmediate() {
        if (this._updateBuffer.length === 0) {
          return;
        }

        const mergedUpdate = Y.mergeUpdatesV2(this._updateBuffer);
        this._updateBuffer.length = 0;

        if (mergedUpdate.length > MAX_UPDATE_BYTES) {
          if (!this.saveState.tooLarge) {
            this._notifyError(
              'A change is too large to be saved. Copy what you need from it, then reload the page.',
            );
          }

          this.saveState.tooLarge = true;
          this._updateSaveState();

          return;
        }

        // Kept until the server acknowledges it, and sent again if the
        // connection drops first
        const updateId = this._updateId++;

        this._unackedUpdates.set(updateId, mergedUpdate);
        this._updateSaveState();

        this._copies.set(updateId, this._keepCopy(mergedUpdate));

        this._sendUpdate(updateId, mergedUpdate);
      }

      /** Stores a copy, and returns its id; undefined if none was stored. */
      private async _keepCopy(update: Uint8Array) {
        if (this._kept == null) {
          return undefined;
        }

        try {
          await this._loadPageKeyring();

          const pageKeyring = this._pageKeyring();

          if (pageKeyring == null) {
            return undefined;
          }

          const id = nanoid();

          await this._kept.edits.put({
            id,
            owner: this._kept.owner,
            pageId: this.page.id,
            data: encryptDocUpdate(pageKeyring, this.page.id, update),
            savedAt: Date.now(),
          });

          return id;
        } catch (error) {
          // No space, or a browser that keeps nothing: it stays in memory
          this._logger.warn('Unable to keep a change: %o', error);

          return undefined;
        }
      }

      private _forgetCopy(updateId: number) {
        const copy = this._copies.get(updateId);

        this._copies.delete(updateId);

        void copy
          ?.then((id) =>
            id == null ? undefined : this._kept?.edits.remove(id),
          )
          .catch((error) => {
            this._logger.warn('Unable to forget a change: %o', error);
          });
      }

      /** Applies and sends what an earlier visit could not get to the server. */
      private async _restore() {
        if (this._kept == null || this._restored) {
          return;
        }

        this._restored = true;

        const copies = await this._kept.edits.ofPage(
          this._kept.owner,
          this.page.id,
        );
        const pageKeyring = this._pageKeyring();

        if (pageKeyring == null) {
          return;
        }

        // Those of this visit are on their way already
        const ours = new Set(await Promise.all(this._copies.values()));

        let unreadable = 0;

        for (const copy of copies.filter(({ id }) => !ours.has(id))) {
          let update: Uint8Array;

          try {
            update = decryptDocUpdate(pageKeyring, this.page.id, copy.data);
          } catch (error) {
            // The page's key was replaced altogether (it was moved)
            unreadable++;
            void this._kept.edits.remove(copy.id);
            continue;
          }

          Y.applyUpdateV2(this.doc, update, this);

          const updateId = this._updateId++;

          this._unackedUpdates.set(updateId, update);
          this._copies.set(updateId, Promise.resolve(copy.id));
          this._sendUpdate(updateId, update);
        }

        this._updateSaveState();

        if (unreadable > 0) {
          this._notifyError(
            'Some changes made here earlier could not be restored.',
          );
          reportError('sync', new Error('A kept change could not be read'));
        }
      }

      private _sendUpdate(updateId: number, update: Uint8Array) {
        // Not queued for later: `onOpen` sends what is unacknowledged
        if (!this.connected) {
          return;
        }

        const pageKeyring = this._pageKeyring();

        if (pageKeyring == null) {
          // It is being derived anew
          void this._loadPageKeyring().then(() => {
            if (
              this._pageKeyring() != null &&
              this._unackedUpdates.has(updateId)
            ) {
              this._sendUpdate(updateId, update);
            }
          });

          return;
        }

        const encryptedData = encryptDocUpdate(
          pageKeyring,
          this.page.id,
          update,
        );

        this.send(
          encodeSingleUpdateFromClientMessage({
            updateId,
            encryptedData,
          }),
          () => {
            this._logger.info(
              `Doc single update message sent (id: ${updateId}, size: ${encryptedData.length})`,
            );
          },
        );
      }
      private _sendDocSingleUpdateMessageThrottled = throttle(
        () => this._sendDocSingleUpdateMessageImmediate(),
        200,
        { leading: false },
      );

      // Awareness update handling

      private _handleAwarenessUpdate = ({
        added,
        updated,
        removed,
      }: IAwarenessChanges) => {
        if (
          !added.includes(this.doc.clientID) &&
          !updated.includes(this.doc.clientID) &&
          !removed.includes(this.doc.clientID)
        ) {
          return;
        }

        // Every change of ours, and the awareness's own renewal (peers forget
        // a client that stays silent). The throttle bounds the rate
        this._sendAwarenessMessageThrottled();
      };

      private _sendAwarenessMessageImmediate = () => {
        const pageKeyring = this._pageKeyring();

        if (pageKeyring == null) {
          return;
        }

        const awarenessUpdate = encryptAwareness(
          pageKeyring,
          this.page.id,
          awarenessProtocol.encodeAwarenessUpdate(this.awareness, [
            this.doc.clientID,
          ]),
        );

        this.send(encodeAwarenessMessage([awarenessUpdate]), () => {
          this._logger.info(
            `Awareness message sent (size: ${awarenessUpdate.length})`,
          );
        });
      };
      private _sendAwarenessMessageThrottled = throttle(
        this._sendAwarenessMessageImmediate,
        200,
        { leading: false },
      );

      // Message handling

      private _handleMessage(bytes: Uint8Array) {
        let message: ReturnType<typeof decodeServerMessage>;

        try {
          message = decodeServerMessage(bytes);
        } catch (error) {
          this._logger.error('Unable to read message: %o', error);

          return;
        }

        if (this._waiting == null && this._pageKeyring() != null) {
          this._dispatch(message);

          return;
        }

        // Dropping it would lose it for good: it waits for the key
        const waiting = (this._waiting ?? Promise.resolve())
          .then(async () => {
            await this._loadPageKeyring();

            if (this._pageKeyring() == null) {
              this._resyncLater();
            } else {
              this._dispatch(message);
            }
          })
          .catch((error) => {
            this._logger.error('Message failed: %o', error);
            reportError('sync', error);
          })
          .finally(() => {
            if (this._waiting === waiting) {
              this._waiting = undefined;
            }
          });

        this._waiting = waiting;
      }

      private async _loadPageKeyring() {
        if (this._pageKeyring() != null) {
          return;
        }

        const groupId =
          this.page.groupId ?? (await pageGroupIds()(this.page.id).getAsync());

        if (groupId != null) {
          await pageKeyrings()(`${groupId}:${this.page.id}`).getAsync();
        }
      }

      /** Reconnects, which has the server send everything again. */
      private _resyncLater() {
        if (
          this._resyncTimer != null ||
          Date.now() - this._lastResync < RESYNC_MIN_INTERVAL_MS
        ) {
          return;
        }

        this._resyncTimer = setTimeout(() => {
          this._resyncTimer = undefined;
          this._lastResync = Date.now();

          this.wake({ stale: true });
        }, RESYNC_DELAY_MS);
      }

      private _dispatch(message: ReturnType<typeof decodeServerMessage>) {
        if (message.type === CollabMessageType.AWARENESS) {
          this._handleAwarenessMessage(message.updates);
        } else {
          this._handleDocMessage(message.doc);
        }
      }

      private _handleAwarenessMessage(updates: Uint8Array[]) {
        this._logger.info('Awareness message received');

        const pageKeyring = this._pageKeyring();

        if (pageKeyring == null) {
          return;
        }

        for (const update of updates) {
          this._applyOrSkip(() =>
            awarenessProtocol.applyAwarenessUpdate(
              this.awareness,
              decryptAwareness(pageKeyring, this.page.id, update),
              this,
            ),
          );
        }
      }

      /**
       * An update we cannot read (other keys, damaged) is skipped.
       * Returns whether it was applied.
       */
      private _applyOrSkip(apply: () => void) {
        try {
          apply();

          return true;
        } catch (error) {
          this._logger.warn(
            'Ignored an update that could not be applied: %o',
            error,
          );

          return false;
        }
      }

      private _handleDocMessage(message: ServerDocMessage) {
        switch (message.type) {
          case CollabServerDocMessageType.ALL_UPDATES_UNMERGED:
            this._handleAllUpdatesUnmerged(message);
            break;
          case CollabServerDocMessageType.UPDATES_PART: {
            const pageKeyring = this._pageKeyring();

            if (pageKeyring == null) {
              return;
            }

            this._skippedInParts += this._applyStored(
              pageKeyring,
              message.updates,
            );

            // Not queued: a new connection starts over
            if (this.connected) {
              this.send(encodeNextUpdatesMessage(message.updateIndex));
            }
            break;
          }
          case CollabServerDocMessageType.SINGLE_UPDATE: {
            const pageKeyring = this._pageKeyring();

            if (pageKeyring == null) {
              return;
            }

            this._logger.info(
              `Doc single update message received (size: ${message.encryptedData.length})`,
            );

            const applied = this._applyOrSkip(() =>
              Y.applyUpdateV2(
                this.doc,
                decryptDocUpdate(
                  pageKeyring,
                  this.page.id,
                  message.encryptedData,
                ),
                this,
              ),
            );

            if (!applied) {
              this._resyncLater();
            }
            break;
          }
          case CollabServerDocMessageType.SINGLE_UPDATE_ACK:
            this._unackedUpdates.delete(message.updateId);
            this._forgetCopy(message.updateId);
            this._updateSaveState();

            this._logger.info(
              `Doc single update ack message received (id: ${message.updateId})`,
            );
            break;
        }
      }

      /** Returns how many could not be read. */
      private _applyStored(
        pageKeyring: SymmetricKeyring,
        encryptedUpdates: Uint8Array[],
      ) {
        let skipped = 0;

        this.doc.transact(() => {
          for (const encryptedUpdate of encryptedUpdates) {
            const applied = this._applyOrSkip(() =>
              Y.applyUpdateV2(
                this.doc,
                decryptDocUpdate(pageKeyring, this.page.id, encryptedUpdate),
                this,
              ),
            );

            if (!applied) {
              skipped++;
            }
          }
          // Its own changes are not sent back to the server
        }, this);

        return skipped;
      }

      private _handleAllUpdatesUnmerged(
        message: Extract<
          ServerDocMessage,
          { type: CollabServerDocMessageType.ALL_UPDATES_UNMERGED }
        >,
      ) {
        this._logger.info('Doc all updates unmerged message received');

        const groupId = this.page.groupId;
        const pageKeyring = this._pageKeyring();

        if (groupId == null || pageKeyring == null) {
          return;
        }

        const skipped =
          this._skippedInParts +
          this._applyStored(pageKeyring, message.updates);
        this._skippedInParts = 0;

        if (skipped > 0) {
          this._logger.error(`Could not read ${skipped} stored updates`);

          if (!this.incomplete) {
            this._notifyError(
              'Some changes to this page could not be read. Reload the page to try again.',
            );
          }
        }

        this.incomplete = skipped > 0;

        this.synced.resolve();

        this.doc.on('updateV2', this._handleDocUpdate);

        // A document that lacks some of the page can't take them
        if (!this.incomplete) {
          void this._restore().catch((error) => {
            this._logger.error('Unable to restore kept changes: %o', error);
            reportError('sync', error);
          });
        }

        // The server asks for an answer when the page key is due for rotation
        // or a snapshot is wanted. The answer replaces the stored updates, so a
        // document that lacks some of them must not be sent

        if (message.requestId != null && !this.incomplete) {
          void this._answerRequest(
            message,
            message.requestId,
            groupId,
            pageKeyring,
          ).catch((error) => {
            this._logger.error('Request answer failed: %o', error);
            reportError('sync', error);
          });
        }
      }

      private async _answerRequest(
        message: { updateIndex: number } & Pick<
          Extract<
            ServerDocMessage,
            { type: CollabServerDocMessageType.ALL_UPDATES_UNMERGED }
          >,
          'rotation' | 'createSnapshot'
        >,
        requestId: Uint8Array,
        groupId: string,
        pageKeyring: SymmetricKeyring,
      ) {
        let keyring = pageKeyring;
        let rotation;

        if (message.rotation != null) {
          this._logger.info('Rotating page key');

          // Loads the keyring if it is not at hand, and fails if the user has none
          const groupContentKeyring =
            await groupContentKeyrings()(groupId).getAsync();

          if (groupContentKeyring == null) {
            throw new Error("The group's content keyring is not available");
          }

          const rotated = rotatePageKey({
            pageId: this.page.id,
            pageKeyring,
            groupContentKeyring,
            request: message.rotation,
          });

          keyring = rotated.keyring;
          rotation = rotated;
        }

        const document = Y.encodeStateAsUpdateV2(this.doc);

        const answer = encodeAllUpdatesUnmergedResponseMessage({
          requestId,
          rotation,
          updateIndex: message.updateIndex,
          encryptedUpdate: encryptDocUpdate(keyring, this.page.id, document),
          snapshot: message.createSnapshot
            ? createSnapshot({
                pageId: this.page.id,
                pageKeyring: keyring,
                document,
              })
            : undefined,
        });

        if (answer.length > MAX_ANSWER_BYTES) {
          this._logger.warn(
            `The page is too large to merge (${answer.length} bytes)`,
          );
          // Its log only grows: worth knowing that such a page exists
          reportError('sync', new Error('A page is too large to merge'));

          return;
        }

        this.send(answer, () => {
          this._logger.info('Doc all updates merged message sent');
        });
      }

      override disconnect() {
        this._logger.info('Disconnecting');

        clearTimeout(this._resyncTimer);
        this._resyncTimer = undefined;

        this.disableLocalAwareness();

        this.saveState.connected = false;

        super.disconnect();
      }

      destroy() {
        this.doc.off('updateV2', this._handleDocUpdate);

        // What was typed a moment ago is still waiting to be sent
        this._sendDocSingleUpdateMessageImmediate();

        this.disconnect();

        this._updateBuffer.length = 0;
        this._unackedUpdates.clear();
        this.saveState.tooLarge = false;
        this._updateSaveState();
      }
    },
);
export type PageWebsocket = InstanceType<ReturnType<typeof PageWebsocket>>;
