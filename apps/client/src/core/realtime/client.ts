/* eslint-disable @typescript-eslint/no-explicit-any -- values of any shape, stored and read by name */
import type { DataFieldName, DataKey, DataPrefix } from '@deeplib/data';
import type { DeepNotesNotification } from '@deeplib/misc';
import {
  RealtimeClientMessageType,
  RealtimeCommandType,
  RealtimeServerMessageType,
} from '@deeplib/misc';
import { getFullKey } from '@stdlib/misc';
import { ClientSocket, Resolvable, splitStr } from '@stdlib/misc';
import * as decoding from 'lib0/decoding';
import * as encoding from 'lib0/encoding';
import { isEqual, once, throttle } from 'lodash';
import { pack, unpack } from 'msgpackr';
import { mainLogger } from 'src/shared/utils/logger';
import { trackReads } from 'src/shared/utils/track-reads';
import { createUnloadGuard } from 'src/shared/utils/unload-guard';
import { reactive, toRaw } from 'vue';

import { RealtimeContext } from './context';

export interface RealtimeCommand {
  type: RealtimeCommandType;
  args: unknown;

  /** Who waits for the answer (`HGET` and `HSET`). */
  response?: Resolvable<any>;
}

export const RealtimeClient = once(
  () =>
    class extends ClientSocket() {
      private _nextCommandId = 0;

      private readonly _logger = mainLogger.sub('RealtimeClient');

      private readonly _hsetBuffer = new Map<string, any>();
      /** Writes made here that the server has not answered. */
      private _pendingWrites = 0;
      private readonly _unloadGuard = createUnloadGuard();

      readonly saveState = reactive({ connected: false, unsaved: false });

      readonly commandBuffer: RealtimeCommand[] = [];
      /** Commands sent and not answered yet, by command ID. */
      private readonly _unanswered = new Map<number, RealtimeCommand>();

      /** Values set while offline, sent along with the new subscriptions. */
      private readonly _setWhileOffline = new Set<string>();

      readonly subscriptions: Record<string, Set<RealtimeContext>> = {};
      readonly pending = reactive(new Map<string, Resolvable<any>>());
      readonly changed = new Set<string>();

      get loading() {
        return this.pending.size > 0;
      }

      readonly values: Record<string, any> = reactive({});

      readonly globalCtx = new (RealtimeContext())();

      constructor(
        private readonly _onUserNotification: (
          notification: DeepNotesNotification,
        ) => Promise<void>,
        beforeConnect?: () => Promise<boolean>,
        private readonly _onReconnect?: () => unknown,
        private readonly _onWriteRefused?: () => unknown,
      ) {
        super(process.env.REALTIME_SERVER_URL, beforeConnect);
      }

      private _hasOpened = false;

      override onOpen() {
        this.saveState.connected = true;

        // Subscribed values are asked for again below. What the server only
        // pushes (notifications) has to be loaded by whoever shows it
        if (this._hasOpened) {
          void this._onReconnect?.();
        }

        this._hasOpened = true;

        // The server knows nothing of this connection: every subscription is
        // made anew, which replaces whatever was still waiting to be sent
        const commands = this.commandBuffer.filter(
          ({ type }) =>
            type === RealtimeCommandType.HGET ||
            type === RealtimeCommandType.HSET,
        );

        this._setWhileOffline.clear();

        for (const { type, args } of commands) {
          if (type === RealtimeCommandType.HSET) {
            const [prefix, suffix, field] = args as [string, string, string];

            const fullKey = getFullKey(prefix, suffix, field);

            // Only a value that is shown has something to protect
            if (fullKey in this.values) {
              this._setWhileOffline.add(fullKey);
            }
          }
        }

        for (const fullKey of Object.keys(this.subscriptions)) {
          const [key, field] = splitStr(fullKey, '>', 2);
          const [prefix, suffix] = splitStr(key, ':', 2);

          commands.push({
            type: RealtimeCommandType.SUBSCRIBE,
            args: [prefix, suffix, field],
          });
        }

        this.commandBuffer.splice(0, this.commandBuffer.length, ...commands);

        this.flushCommandBuffer();
      }

      override onSocketLost() {
        this.saveState.connected = false;

        // Their answers will not come: ask again on the next connection
        this.commandBuffer.unshift(...this._unanswered.values());
        this._unanswered.clear();
      }

      override onMessage(data: ArrayBuffer) {
        this._handleMessage(new Uint8Array(data));
      }

      // Get commands

      async mhgetCoalesce(
        items: DataKey[],
        params?: { subscribe?: boolean; ctx?: RealtimeContext },
      ) {
        if (params?.subscribe) {
          return await (params.ctx ?? this.globalCtx).mhgetCoalesceAsync(items);
        } else {
          this.markAsDependencies(
            items.map(([prefix, suffix, field]) =>
              getFullKey(prefix, suffix, field),
            ),
          );

          for (const item of items) {
            const [prefix, suffix, field] = item;
            const value = await this.hget(prefix, suffix, field, params);

            if (value != null) {
              return value;
            }
          }
        }
      }
      async mhget(
        items: DataKey[],
        params?: { subscribe?: boolean; ctx?: RealtimeContext },
      ) {
        return await Promise.all(
          items.map(([prefix, suffix, field]) =>
            this.hget(prefix, suffix, field, params),
          ),
        );
      }
      async hmget<
        DataPrefix_ extends DataPrefix,
        DataField extends
          DataFieldName<DataPrefix_> = DataFieldName<DataPrefix_>,
      >(
        prefix: DataPrefix_,
        suffix: string,
        fields: DataField[],
        params?: { subscribe?: boolean; ctx?: RealtimeContext },
      ) {
        return await Promise.all(
          fields.map((field) => this.hget(prefix, suffix, field, params)),
        );
      }
      async hget<
        DataPrefix_ extends DataPrefix,
        DataField extends
          DataFieldName<DataPrefix_> = DataFieldName<DataPrefix_>,
      >(
        prefix: DataPrefix_,
        suffix: string,
        field: DataField,
        params?: { subscribe?: boolean; ctx?: RealtimeContext },
      ) {
        if (params?.subscribe) {
          return await (params.ctx ?? this.globalCtx).hgetAsync(
            prefix,
            suffix,
            field,
          );
        }

        // Try to get subscribed value

        const fullKey = getFullKey(prefix, suffix, field);

        if (this.isSynced(prefix, suffix, field)) {
          return this.values[fullKey];
        }

        // Add request to buffer

        const resolvable = new Resolvable<any>();

        this.pushCommand({
          type: RealtimeCommandType.HGET,
          args: [prefix, suffix, field],
          response: resolvable,
        });

        // Wait for response

        const response = await resolvable;

        this._logger.sub('hget response').info(`${fullKey} (${response})`);

        return response;
      }

      // Set commands

      hset<
        DataPrefix_ extends DataPrefix,
        DataField extends
          DataFieldName<DataPrefix_> = DataFieldName<DataPrefix_>,
      >(prefix: DataPrefix_, suffix: string, field: DataField, value: unknown) {
        const fullKey = getFullKey(prefix, suffix, field);

        // Set subscribed value

        if (fullKey in this.subscriptions) {
          this.values[fullKey] = value;
        }

        // Add to buffer

        if (this._hsetBuffer.size === 0) {
          setTimeout(this._flushHSetBuffer);
        }

        this._hsetBuffer.set(fullKey, value);
        this._updateSaveState();
      }

      private _updateSaveState() {
        this.saveState.unsaved =
          this._hsetBuffer.size > 0 || this._pendingWrites > 0;

        this._unloadGuard.set(this.saveState.unsaved);
      }

      private _pushWrite(prefix: string, suffix: string, args: unknown[]) {
        const response = new Resolvable<unknown>();

        this._pendingWrites++;

        void response.then((written) => {
          this._pendingWrites--;
          this._updateSaveState();

          if (written !== true) {
            void this._onWriteRefused?.();

            // What is shown here is not what is stored: ask for it
            this._resubscribe(
              prefix as DataPrefix,
              suffix,
              args[2] as DataFieldName<DataPrefix>,
            );
          }
        });

        this.pushCommand({
          type: RealtimeCommandType.HSET,
          args,
          response,
        });
      }
      hmset<
        DataPrefix_ extends DataPrefix,
        DataField extends
          DataFieldName<DataPrefix_> = DataFieldName<DataPrefix_>,
      >(prefix: DataPrefix_, suffix: string, values: Record<DataField, any>) {
        for (const [field, value] of Object.entries<any>(values)) {
          this.hset(prefix, suffix, field as DataField, value);
        }
      }

      private _flushHSetBuffer = throttle(
        () => {
          for (const [fullKey, value] of this._hsetBuffer) {
            const [key, field] = splitStr(fullKey, '>', 2);
            const [prefix, suffix] = splitStr(key, ':', 2);

            this._pushWrite(prefix, suffix, [prefix, suffix, field, value]);
          }

          this._hsetBuffer.clear();
        },
        500,
        { leading: false },
      );

      // Command buffer

      pushCommand(command: RealtimeCommand) {
        this.commandBuffer.push(command);

        if (this.commandBuffer.length === 1) {
          setTimeout(this.flushCommandBuffer);
        }
      }

      _resubscribe<
        DataPrefix_ extends DataPrefix,
        DataField extends
          DataFieldName<DataPrefix_> = DataFieldName<DataPrefix_>,
      >(prefix: DataPrefix_, suffix: string, field: DataField) {
        if (`${prefix}:${suffix}>${field}` in this.subscriptions) {
          this.pushCommand({
            type: RealtimeCommandType.SUBSCRIBE,
            args: [prefix, suffix, field],
          });
        }
      }

      flushCommandBuffer = () => {
        // Kept until there is a connection (see `onOpen`)
        if (this.commandBuffer.length === 0 || !this.connected) {
          return;
        }

        const encoder = new encoding.Encoder();

        encoding.writeVarUint(encoder, RealtimeClientMessageType.REQUEST);

        encoding.writeVarUint(encoder, this._nextCommandId);

        encoding.writeVarUint(encoder, this.commandBuffer.length);

        for (const [index, command] of this.commandBuffer.entries()) {
          encoding.writeVarUint(encoder, command.type);
          encoding.writeVarUint8Array(encoder, pack(command.args));

          if (command.response != null) {
            this._unanswered.set(this._nextCommandId + index, command);
          }
        }

        this._nextCommandId += this.commandBuffer.length;
        this.commandBuffer.length = 0;

        this.send(encoding.toUint8Array(encoder));
      };

      // Handle messages

      private _handleMessage(message: Uint8Array) {
        this._logger.sub('_handleMessage').info('Received message');

        const decoder = new decoding.Decoder(message);
        const messageType = decoding.readVarUint(decoder);

        switch (messageType) {
          case RealtimeServerMessageType.RESPONSE:
            this._handleResponse(decoder);
            break;
          case RealtimeServerMessageType.DATA_NOTIFICATION:
            this._handleDataNotification(decoder);
            break;
          case RealtimeServerMessageType.USER_NOTIFICATION:
            void this._handleUserNotification(decoder);
            break;
          default:
            throw new Error(`Unknown message type ${messageType}`);
        }
      }
      private _handleResponse(decoder: decoding.Decoder) {
        const numCommands = decoding.readVarUint(decoder);

        for (let i = 0; i < numCommands; i++) {
          const commandId = decoding.readVarUint(decoder);

          const response = unpack(decoding.readVarUint8Array(decoder));

          this._unanswered.get(commandId)?.response?.resolve(response);
          this._unanswered.delete(commandId);
        }
      }
      private _handleDataNotification(decoder: decoding.Decoder) {
        const numItems = decoding.readVarUint(decoder);

        for (let i = 0; i < numItems; i++) {
          const prefix = decoding.readVarString(decoder);
          const suffix = decoding.readVarString(decoder);
          const field = decoding.readVarString(decoder);
          const value = unpack(decoding.readVarUint8Array(decoder));

          const fullKey = getFullKey(prefix, suffix, field);

          if (
            prefix === 'group-member' &&
            field === 'role' &&
            this.isSynced(prefix, suffix, field) &&
            value !== this.values[fullKey]
          ) {
            const groupId = splitStr(suffix, ':', 2)[0];

            this._resubscribe('group', groupId, 'encrypted-content-keyring');
            this._resubscribe('group', groupId, 'encrypted-name');
            this._resubscribe('group', groupId, 'encrypted-private-keyring');
            this._resubscribe('group', groupId, 'permanent-deletion-date');

            this._resubscribe(
              'group-join-invitation',
              suffix,
              'encrypted-name',
            );
            this._resubscribe('group-join-invitation', suffix, 'exists');
            this._resubscribe('group-join-invitation', suffix, 'role');

            this._resubscribe('group-join-request', suffix, 'encrypted-name');
            this._resubscribe('group-join-request', suffix, 'rejected');
            this._resubscribe('group-join-request', suffix, 'exists');

            this._resubscribe('group-member', suffix, 'encrypted-name');
            this._resubscribe('group-member', suffix, 'exists');
            this._resubscribe('group-member', suffix, 'role');

            for (const [fullKey, value] of Object.entries(this.values)) {
              if (
                fullKey.endsWith('>group-id') &&
                fullKey.startsWith('page:') &&
                value === groupId
              ) {
                const key = splitStr(fullKey, '>', 2)[0];
                const pageId = splitStr(key, ':', 2)[1];

                this._resubscribe('page', pageId, 'encrypted-absolute-title');
                this._resubscribe('page', pageId, 'encrypted-relative-title');
                this._resubscribe(
                  'page',
                  pageId,
                  'encrypted-symmetric-keyring',
                );

                this._resubscribe('page', pageId, 'permanent-deletion-date');

                this._resubscribe('page-backlinks', pageId, 'list');

                this._resubscribe('page-snapshots', pageId, 'infos');
              }
            }
          }

          if (!(fullKey in this.subscriptions)) {
            continue;
          }

          // A new connection sends every value again. What is the same is left
          // alone, so that nothing reloads. What was set while offline may
          // still be on its way, and is newer than this
          const isNewerHere = this._setWhileOffline.delete(fullKey);
          const changed = !(
            fullKey in this.values &&
            (isNewerHere || isEqual(toRaw(this.values[fullKey]), value))
          );

          if (changed) {
            this.values[fullKey] = value;

            this.changed.add(fullKey);
            setTimeout(() => this.changed.delete(fullKey));
          }

          this.pending.get(fullKey)?.resolve(this.values[fullKey]);
          this.pending.delete(fullKey);

          for (const ctx of this.subscriptions[fullKey]) {
            if (changed) {
              ctx.changed.add(fullKey);
              setTimeout(() => ctx.changed.delete(fullKey));
            }

            ctx.pending.delete(fullKey);
          }
        }
      }
      private _handleUserNotification(decoder: decoding.Decoder) {
        const notification: DeepNotesNotification = unpack(
          decoding.readVarUint8Array(decoder),
        );

        return this._onUserNotification(notification);
      }

      isSynced(prefix: string, suffix: string, field: string) {
        const fullKey = getFullKey(prefix, suffix, field);

        this.markAsDependencies([fullKey]);

        return fullKey in this.subscriptions && fullKey in this.values;
      }

      markAsDependencies(fullKeys: string[]) {
        for (const fullKey of fullKeys) {
          trackReads(this.values[fullKey]);
        }
      }
    },
);
export type RealtimeClient = InstanceType<ReturnType<typeof RealtimeClient>>;
