import type { DataFieldName, DataKey, DataPrefix } from '@deeplib/data';
import { RealtimeCommandType } from '@deeplib/misc';
import { getFullKey } from '@stdlib/misc';
import { Resolvable } from '@stdlib/misc';
import { once } from 'lodash';
import { appRuntime } from 'src/core/app-runtime-state';
import { mainLogger } from 'src/shared/utils/logger';
import { onBeforeUnmount, reactive } from 'vue';

export const RealtimeContext = once(
  () =>
    class {
      private readonly _logger = mainLogger.sub('RealtimeContext');

      /** What this context is subscribed to, by full key. */
      readonly subscriptions = new Map<string, [DataPrefix, string, string]>();
      readonly pending = reactive(new Set<string>());
      readonly changed = new Set<string>();

      get loading() {
        return this.pending.size > 0;
      }

      async mhgetCoalesceAsync(items: DataKey[]) {
        appRuntime.realtime.markAsDependencies(
          items.map(([prefix, suffix, field]) =>
            getFullKey(prefix, suffix, field),
          ),
        );

        for (const item of items) {
          const [prefix, suffix, field] = item;
          const value = await this.hgetAsync(prefix, suffix, field);

          if (value != null) {
            return value;
          }
        }
      }
      async mhgetAsync(items: DataKey[]) {
        return await Promise.all(
          items.map(([prefix, suffix, field]) =>
            this.hgetAsync(prefix, suffix, field),
          ),
        );
      }
      async hgetAsync<
        DataPrefix_ extends DataPrefix,
        DataField extends
          DataFieldName<DataPrefix_> = DataFieldName<DataPrefix_>,
      >(prefix: DataPrefix_, suffix: string, field: DataField) {
        this._subscribe(prefix, suffix, field);

        const fullKey = getFullKey(prefix, suffix, field);

        if (appRuntime.realtime.isSynced(prefix, suffix, field)) {
          return appRuntime.realtime.values[fullKey];
        }

        return await appRuntime.realtime.pending.get(fullKey);
      }

      mhgetCoalesce(items: DataKey[]) {
        for (const item of items) {
          const [prefix, suffix, field] = item;
          const value = this.hget(prefix, suffix, field);

          if (!appRuntime.realtime.isSynced(prefix, suffix, field)) {
            return;
          }

          if (value != null) {
            return value;
          }
        }
      }
      mhget(items: DataKey[]) {
        return items.map(([prefix, suffix, field]) =>
          this.hget(prefix, suffix, field),
        );
      }
      hmget<
        DataPrefix_ extends DataPrefix,
        DataField extends
          DataFieldName<DataPrefix_> = DataFieldName<DataPrefix_>,
      >(prefix: DataPrefix_, suffix: string, fields: DataField[]) {
        return fields.map((field) => this.hget(prefix, suffix, field));
      }
      hget<
        DataPrefix_ extends DataPrefix,
        DataField extends
          DataFieldName<DataPrefix_> = DataFieldName<DataPrefix_>,
      >(prefix: DataPrefix_, suffix: string, field: DataField) {
        if (process.env.SERVER) {
          return;
        }

        this._subscribe(prefix, suffix, field);

        return appRuntime.realtime.values[getFullKey(prefix, suffix, field)];
      }

      private _subscribe(prefix: DataPrefix, suffix: string, field: string) {
        // An ID not known yet: there is nothing to ask for, and a computed that
        // reads this runs again once it is
        if (!suffix) {
          return;
        }

        const fullKey = getFullKey(prefix, suffix, field);

        if (this.subscriptions.has(fullKey)) {
          return;
        }

        this._logger.sub('subscribe').info(fullKey);

        this.subscriptions.set(fullKey, [prefix, suffix, field]);

        if (!appRuntime.realtime.isSynced(prefix, suffix, field)) {
          appRuntime.realtime.pending.set(fullKey, new Resolvable());
          this.pending.add(fullKey);
        }

        appRuntime.realtime.subscriptions[fullKey] ??= new Set();
        appRuntime.realtime.subscriptions[fullKey].add(this);

        if (appRuntime.realtime.subscriptions[fullKey].size === 1) {
          appRuntime.realtime.pushCommand({
            type: RealtimeCommandType.SUBSCRIBE,
            args: [prefix, suffix, field],
          });
        }
      }
      unsubscribe(prefix: DataPrefix, suffix: string, field: string) {
        const fullKey = getFullKey(prefix, suffix, field);

        if (!this.subscriptions.has(fullKey)) {
          return;
        }

        this._logger.sub('unsubscribe').info(fullKey);

        this.subscriptions.delete(fullKey);

        this.pending.delete(fullKey);

        appRuntime.realtime.subscriptions[fullKey].delete(this);

        if (appRuntime.realtime.subscriptions[fullKey].size === 0) {
          delete appRuntime.realtime.subscriptions[fullKey];

          appRuntime.realtime.pending.get(fullKey)?.resolve(undefined);
          appRuntime.realtime.pending.delete(fullKey);

          delete appRuntime.realtime.values[fullKey];

          appRuntime.realtime.pushCommand({
            type: RealtimeCommandType.UNSUBSCRIBE,
            args: [prefix, suffix, field],
          });
        }
      }

      destroy() {
        for (const [prefix, suffix, field] of [
          ...this.subscriptions.values(),
        ]) {
          this.unsubscribe(prefix, suffix, field);
        }
      }
    },
);
export type RealtimeContext = InstanceType<ReturnType<typeof RealtimeContext>>;

export function useRealtimeContext() {
  const ctx = new (RealtimeContext())();

  onBeforeUnmount(() => ctx.destroy());

  return ctx;
}
