/* eslint-disable @typescript-eslint/no-explicit-any -- values of any shape, stored and read by name */
import { assertLocksHeld } from '@stdlib/locks';
import {
  coalesce,
  mainLogger,
  nanoidToBytes,
  objFromEntries,
  splitStr,
} from '@stdlib/misc';
import { equalUint8Arrays } from '@stdlib/misc';
import { pack, unpack } from 'msgpackr';
import { nanoid } from 'nanoid';
import type { TransactionOrKnex } from 'objection';
import { Model } from 'objection';
import type { Logger } from 'unilogr';

import type { DataField } from './data-field';
import type { DataHash, DataHashes } from './data-hash';
import { DataTransaction } from './data-transaction';
import type { PubSub } from './pubsub';

/** What this file uses of a Knex patch. */
interface PatchQuery extends PromiseLike<unknown> {
  returning(columns: string[]): PatchQuery;
}

export const classLogger: Logger = mainLogger.sub('DataAbstraction');

interface FieldInfo {
  name: string;
  fullKey: string;
  infos: DataField | undefined;
}

export interface HMGetParams {
  trx?: TransactionOrKnex;
  dtrx?: DataTransaction;
}

export interface WriteParams {
  /** The database is written elsewhere (a cascade, say): only tell listeners */
  notifyOnly?: boolean;

  dtrx?: DataTransaction;
}

export interface HMSetParams extends WriteParams {
  origin?: unknown;
}

export interface DataUpdateParams {
  prefix: string;
  suffix: string;
  key: string;
  field: string;

  value: unknown;

  origin?: unknown;
}
export type DataUpdateListener = (params: DataUpdateParams) => void;

export interface UpdateSubscription {
  /** Resolves once changes made by others are being received */
  ready: Promise<void>;

  remove(): void;
}

/**
 * The fields of the hash behind a prefix. Given a union of prefixes, any field
 * of any of them: a key checked at run time can be passed on, while a literal
 * prefix still allows only its own fields.
 */
export type FieldNameOf<
  DataHashes_ extends DataHashes,
  DataPrefix_ extends keyof DataHashes_,
> = Extract<KeysOfUnion<DataHashes_[DataPrefix_]['fields']>, string>;

type KeysOfUnion<T> = T extends unknown ? keyof T : never;

/** A prefix, the id of a hash and one of that prefix's fields. */
export type DataKeyOf<
  DataHashes_ extends DataHashes,
  DataPrefix_ extends Extract<keyof DataHashes_, string> = Extract<
    keyof DataHashes_,
    string
  >,
> = DataPrefix_ extends unknown
  ? [DataPrefix_, string, FieldNameOf<DataHashes_, DataPrefix_>]
  : never;

export class DataAbstraction<
  DataHashes_ extends DataHashes = any,
  DataPrefix extends Extract<keyof DataHashes_, string> = Extract<
    keyof DataHashes_,
    string
  >,
> {
  private readonly _inflightReads = new Map<string, Promise<any[]>>();

  private readonly _updates = new Map<
    string,
    { listeners: Set<DataUpdateListener>; subscription: Promise<() => void> }
  >();

  // Tells this instance's own messages apart. Not one per process: several
  // instances can share one, and each must hear the others
  private readonly _publisherId = nanoidToBytes(nanoid());

  constructor(
    readonly dataHashes: DataHashes_,
    readonly pubsub: PubSub,
  ) {}

  // Get

  async mhgetCoalesce(
    items: [DataPrefix, string, FieldNameOf<DataHashes_, DataPrefix>][],
    params?: HMGetParams,
  ) {
    const results = await this.mhget(items, params);

    return coalesce(...results);
  }
  /** One read per row, however many of its fields are asked for */
  async mhget(
    items: [DataPrefix, string, FieldNameOf<DataHashes_, DataPrefix>][],
    params?: HMGetParams,
  ) {
    const rows = new Map<
      string,
      {
        prefix: DataPrefix;
        suffix: string;
        fields: FieldNameOf<DataHashes_, DataPrefix>[];
        indexes: number[];
      }
    >();

    items.forEach(([prefix, suffix, field], index) => {
      const key = `${prefix}:${suffix}`;

      let row = rows.get(key);

      if (row == null) {
        row = { prefix, suffix, fields: [], indexes: [] };
        rows.set(key, row);
      }

      row.fields.push(field);
      row.indexes.push(index);
    });

    const results: any[] = Array(items.length);

    await Promise.all(
      Array.from(rows.values(), async (row) => {
        const values = await this.hmget(
          row.prefix,
          row.suffix,
          row.fields,
          params,
        );

        row.indexes.forEach((index, i) => (results[index] = values[i]));
      }),
    );

    return results;
  }
  async hget<
    DataPrefix_ extends DataPrefix,
    DataField_ extends FieldNameOf<DataHashes_, DataPrefix_> = FieldNameOf<
      DataHashes_,
      DataPrefix_
    >,
  >(
    prefix: DataPrefix_,
    suffix: string,
    field: DataField_,
    params?: HMGetParams,
  ) {
    return (await this.hmget(prefix, suffix, [field], params))[0] as any;
  }
  /** Throws if the database cannot be read: that is not the same as not found */
  async hmget<
    DataPrefix_ extends DataPrefix,
    DataField_ extends FieldNameOf<DataHashes_, DataPrefix_> = FieldNameOf<
      DataHashes_,
      DataPrefix_
    >,
  >(
    prefix: DataPrefix_,
    suffix: string,
    fields: DataField_[],
    params?: HMGetParams,
  ): Promise<any[]> {
    if (params != null) {
      return await this._read(prefix, suffix, fields, params);
    }

    // Reads of the same fields that are already on their way share that query.
    // Nothing is kept once it finishes, and any change drops them
    const inflightKey = `${prefix}:${suffix}>${fields.join(',')}`;

    let promise = this._inflightReads.get(inflightKey);

    if (promise == null) {
      promise = this._read(prefix, suffix, fields);

      this._inflightReads.set(inflightKey, promise);

      const done = () => {
        if (this._inflightReads.get(inflightKey) === promise) {
          this._inflightReads.delete(inflightKey);
        }
      };
      promise.then(done, done);
    }

    return await promise;
  }
  private async _read(
    prefix: string,
    suffix: string,
    fields: string[],
    params?: HMGetParams,
  ): Promise<any[]> {
    const dataHash: DataHash | undefined = this.dataHashes[prefix];

    const fieldInfos: FieldInfo[] = fields.map((field) => ({
      name: field,
      fullKey: `${prefix}:${suffix}>${field}`,
      infos: dataHash?.fields[field],
    }));

    let model: unknown;

    // An id that was never set is not looked up
    if (!suffix.includes('undefined')) {
      const columns = new Set(
        fieldInfos.flatMap((field) => field.infos?.columns ?? []),
      );

      model = await dataHash?.get({
        suffix,

        columns: Array.from(columns),

        trx: params?.dtrx?.trx ?? params?.trx,
      });
    }

    return await Promise.all(
      fieldInfos.map(
        async (field) =>
          (await field.infos?.get?.({
            model,
            suffix,
            dataAbstraction: this,
          })) ??
          (model as Record<string, unknown> | undefined)?.[
            field.infos?.columns?.[0] as string
          ],
      ),
    );
  }

  // Set

  /** The values of all fields, as far as `model` tells them */
  private async _fieldValues(prefix: string, suffix: string, model: unknown) {
    return objFromEntries(
      await Promise.all(
        Object.entries<DataField>(this.dataHashes[prefix]?.fields ?? {}).map(
          async ([name, field]): Promise<[string, unknown]> => {
            let value: unknown;

            try {
              value =
                (await field?.get?.({
                  model: model as any,
                  suffix,
                  dataAbstraction: this,
                })) ??
                (model as Record<string, unknown> | undefined)?.[
                  field?.columns?.[0] as string
                ];
            } catch (error) {
              // The value stays undefined
              classLogger.warn(`Failed to read field ${name}: %o`, error);
            }

            return [name, value];
          },
        ),
      ),
    );
  }

  async insert<
    DataPrefix_ extends DataPrefix,
    Model extends DataHashes_[DataPrefix_]['model'],
  >(
    prefix: DataPrefix_,
    suffix: string,
    model: Partial<InstanceType<Awaited<ReturnType<Model>>>>,
    params?: WriteParams,
  ) {
    this._inflightReads.clear();

    let result;

    if (!params?.notifyOnly) {
      result = await (await this.dataHashes[prefix].model())
        .query(params?.dtrx?.trx)
        .insert(model);
    }

    await this.hmset(
      prefix,
      suffix,
      (await this._fieldValues(prefix, suffix, model)) as any,
      { ...params, notifyOnly: true },
    );

    return result;
  }

  async patch<
    DataPrefix_ extends DataPrefix,
    Model extends DataHashes_[DataPrefix_]['model'],
  >(
    prefix: DataPrefix_,
    suffix: string,
    model: Partial<InstanceType<Awaited<ReturnType<Model>>>>,
    params?: WriteParams,
  ) {
    this._inflightReads.clear();

    const fields = Object.entries<DataField>(this.dataHashes[prefix].fields);

    // Collect the extra columns of all fields affected

    const extraColumns = new Set<string>();

    for (const [, { columns = [] }] of fields) {
      if (columns.some((column) => column in model)) {
        for (const column of columns) {
          if (!(column in model)) {
            extraColumns.add(column);
          }
        }
      }
    }

    if (!params?.notifyOnly) {
      let patchQuery: PatchQuery = (await this.dataHashes[prefix].model())
        .query(params?.dtrx?.trx)
        .findById(splitStr(suffix, ':'))
        .patch(model);

      if (extraColumns.size > 0) {
        patchQuery = patchQuery.returning(Array.from(extraColumns));
      }

      // The number of rows, or the row itself when columns are returned
      const updated = (await patchQuery) as object | number | undefined;

      // No row to change: there is nothing to tell anyone about
      if (!updated) {
        return;
      }

      model = {
        ...(model as object),
        ...(updated as object),
      };
    } else if (extraColumns.size > 0) {
      const stored = await (
        await this.dataHashes[prefix].model()
      )
        .query(params?.dtrx?.trx)
        .findById(splitStr(suffix, ':'))
        .select(Array.from(extraColumns));

      model = { ...(stored as object), ...(model as object) } as typeof model;
    }

    // Collect the new values of all fields affected

    const newValues: Record<string, any> = {};

    await Promise.all(
      fields.map(async ([fieldName, fieldInfos]) => {
        const columns = fieldInfos.columns ?? [];

        if (columns.every((column) => column in model)) {
          newValues[fieldName] =
            (await fieldInfos.get?.({
              model: model as any,
              suffix,
              dataAbstraction: this,
            })) ?? (model as Record<string, unknown>)[columns[0] as string];
        }
      }),
    );

    await this.hmset(prefix, suffix, newValues as any, {
      ...params,

      notifyOnly: true,
    });
  }

  async delete(prefix: DataPrefix, suffix: string, params?: WriteParams) {
    this._inflightReads.clear();

    if (!params?.notifyOnly) {
      // A failure must reach the caller: swallowed inside a transaction, it
      // would leave one that rolls back while looking committed
      await (
        await this.dataHashes[prefix].model()
      )
        .query(params?.dtrx?.trx)
        .findById(splitStr(suffix, ':'))
        .delete();
    }

    await this.hmset(
      prefix,
      suffix,
      (await this._fieldValues(prefix, suffix, undefined)) as any,
      { ...params, notifyOnly: true },
    );
  }

  async hmset<
    DataPrefix_ extends DataPrefix,
    DataField_ extends FieldNameOf<DataHashes_, DataPrefix_> = FieldNameOf<
      DataHashes_,
      DataPrefix_
    >,
  >(
    prefix: DataPrefix_,
    suffix: string,
    values: Record<DataField_, any>,
    params?: HMSetParams,
  ) {
    this._inflightReads.clear();

    const dataHash: DataHash | undefined = this.dataHashes[prefix];

    const key = `${prefix}:${suffix}`;

    const fields = Object.entries<unknown>(values).map(([name, value]) => ({
      name,
      value,
      fullKey: `${key}>${name}`,
      infos: dataHash?.fields[name],
    }));

    const dtrx = params?.dtrx ?? new DataTransaction();

    if (!params?.notifyOnly) {
      const model: Record<string, unknown> = {};

      for (const field of fields) {
        if (field.infos?.set != null) {
          await field.infos.set({
            model: model as any,
            value: field.value,
            suffix,
          });
        } else if (field.infos?.columns?.length === 1) {
          model[field.infos.columns[0] as string] = field.value;
        }
      }

      await dataHash?.set?.({ suffix, model: model as any, trx: dtrx.trx });
    }

    for (const { name, value, fullKey, infos } of fields) {
      if (!infos?.notifyUpdates) {
        continue;
      }

      const message = Buffer.concat([
        this._publisherId,
        Buffer.from(pack(value)),
      ]);

      this.addToTransaction(dtrx, () => {
        this._handleDataUpdate({
          prefix,
          suffix,
          key,
          field: name,
          value,
          origin: params?.origin,
        });

        return this.pubsub.publish(`data-update|${fullKey}`, message);
      });
    }

    if (params?.dtrx == null) {
      await dtrx.commit();
    }
  }

  // Transactions

  addToTransaction(dtrx: DataTransaction, operation: () => unknown) {
    dtrx.operations.push(operation);
  }

  /**
   * Runs `code` in a database transaction, and what it left to do after a
   * commit once it has one. Under locks, nothing is committed unless they are
   * still held (see @stdlib/locks).
   */
  async transaction<T>(
    code: (dtrx: DataTransaction) => Promise<T>,
    params?: { dtrx?: DataTransaction },
  ): Promise<T> {
    if (params?.dtrx != null) {
      return await code(params.dtrx);
    }

    const dtrx = new DataTransaction();

    const result = await Model.transaction(async (trx) => {
      dtrx.trx = trx;

      const result = await code(dtrx);

      await assertLocksHeld(trx);

      return result;
    });

    await dtrx.commit();

    return result;
  }

  // Data updates

  /** Calls `listener` with each new value of the field, until removed */
  addUpdateListener<
    DataPrefix_ extends DataPrefix,
    DataField_ extends FieldNameOf<DataHashes_, DataPrefix_> = FieldNameOf<
      DataHashes_,
      DataPrefix_
    >,
  >(
    prefix: DataPrefix_,
    suffix: string,
    field: DataField_,
    listener: DataUpdateListener,
  ): UpdateSubscription {
    const fullKey = `${prefix}:${suffix}>${field}`;

    // A read already on its way may be older than what this listener hears
    this._inflightReads.clear();

    let entry = this._updates.get(fullKey);

    if (entry == null) {
      entry = {
        listeners: new Set(),
        subscription: this.pubsub.subscribe(
          `data-update|${fullKey}`,
          (message) => this._receive(fullKey, message),
        ),
      };

      this._updates.set(fullKey, entry);
    }

    entry.listeners.add(listener);

    const current = entry;

    const remove = () => {
      current.listeners.delete(listener);

      if (
        current.listeners.size === 0 &&
        this._updates.get(fullKey) === current
      ) {
        this._updates.delete(fullKey);

        // A subscription that failed has nothing to end
        void current.subscription.then(
          (unsubscribe) => unsubscribe(),
          () => undefined,
        );
      }
    };

    return {
      ready: current.subscription.then(
        () => undefined,
        (error) => {
          remove();
          throw error;
        },
      ),
      remove,
    };
  }

  private _receive(fullKey: string, message: Buffer) {
    if (
      equalUint8Arrays(
        message.subarray(0, this._publisherId.length),
        this._publisherId,
      )
    ) {
      return;
    }

    const [key, field] = splitStr(fullKey, '>', 2);
    const [prefix, suffix] = splitStr(key, ':', 2);

    this._inflightReads.clear();

    this._handleDataUpdate({
      prefix,
      suffix,
      key,
      field,

      value: unpack(message.subarray(this._publisherId.length)),
    });
  }

  private _handleDataUpdate(params: DataUpdateParams) {
    const fullKey = `${params.key}>${params.field}`;

    for (const listener of this._updates.get(fullKey)?.listeners ?? []) {
      listener(params);
    }
  }
}
