import type { DataField } from '@stdlib/data';

/**
 * Whether the user may read a field. A rule can be asynchronous (it may need
 * the user's role in a group), so it must be awaited: a promise is always
 * truthy. A field with no rule is not readable.
 */
export async function userMayGet(
  field: DataField | undefined,
  params: Parameters<NonNullable<DataField['userGettable']>>[0],
) {
  return !!(await field?.userGettable?.(params));
}
