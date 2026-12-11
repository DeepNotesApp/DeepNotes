/**
 * Runs one SQL statement with `$1`-style placeholders, each used once and in
 * order, and scalar parameters only. Knex users should use `knexRunner`.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- rows of any shape
export type SqlRunner = (sql: string, params: unknown[]) => Promise<any[]>;

/** What `knexRunner` uses of a Knex instance or transaction. */
export interface RawQueryable {
  raw(
    sql: string,
    bindings: readonly unknown[],
  ): PromiseLike<{ rows: unknown[] }>;
}

/** Adapts a Knex instance (which uses `?` placeholders) to a `SqlRunner`. */
export function knexRunner(knex: RawQueryable): SqlRunner {
  return async (sql, params) =>
    (await knex.raw(sql.replace(/\$\d+/g, '?'), params)).rows;
}
