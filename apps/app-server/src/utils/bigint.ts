/**
 * A `bigint` column comes back from the database as a string (a JavaScript
 * number cannot hold every bigint, so the driver does not convert it), while
 * the models type it as a number. Ids that stay far below 2^53 are read here.
 * An absent value stays `NaN`, as `parseInt(undefined)` did.
 */
export function bigintToNumber(value: number | string | undefined): number {
  return typeof value === 'number' ? value : parseInt(value ?? '', 10);
}
