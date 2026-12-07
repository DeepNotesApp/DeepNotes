import type { DataAbstraction, DataKeyOf, FieldNameOf } from '@stdlib/data';

import type { dataHashes, DataPrefix } from './data-hashes';

/**
 * The fields of the hash behind a prefix. Given several prefixes, any field of
 * any of them: so a key already checked at run time can be passed on, while a
 * literal prefix still allows only its own fields.
 */
export type DataFieldName<DataPrefix_ extends DataPrefix> = FieldNameOf<
  typeof dataHashes,
  DataPrefix_
>;

/**
 * Where one value lives: a prefix, the id of the hash and a field that the
 * prefix really has.
 */
export type DataKey = DataKeyOf<typeof dataHashes>;

/** The data layer of the app, with every hash it knows. */
export type AppDataAbstraction = DataAbstraction<typeof dataHashes>;

export function hget<
  DataPrefix_ extends DataPrefix,
  DataField_ extends DataFieldName<DataPrefix_> = DataFieldName<DataPrefix_>,
>(
  prefix: DataPrefix_,
  suffix: string,
  field: DataField_,
): [DataPrefix_, string, DataField_] {
  return [prefix, suffix, field];
}

export function hset<
  DataPrefix_ extends DataPrefix,
  DataField_ extends DataFieldName<DataPrefix_> = DataFieldName<DataPrefix_>,
>(
  prefix: DataPrefix_,
  suffix: string,
  field: DataField_,
  value: unknown,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- values of any shape, stored and read by name
): [DataPrefix_, string, DataField_, any] {
  return [prefix, suffix, field, value];
}
