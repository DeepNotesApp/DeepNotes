import type { TransactionOrKnex } from 'objection';
import { Model } from 'objection';

export async function patchMultiple(
  table: string,
  columns: string[],
  types: string[],
  values: unknown[][],
  where: string,
  set: string,
  /**
   * What every updated row must also be, such as the page it belongs to. The
   * ids in `values` often come from a client, and an id alone would let it
   * write any row of the table.
   */
  scope: Record<string, string>,
  params?: { trx: TransactionOrKnex | undefined },
) {
  if (values.length === 0) {
    return;
  }

  const scoped = Object.entries(scope);

  if (scoped.length === 0) {
    throw new Error('A bulk update needs a scope.');
  }

  let query = Model.knex().raw(
    `
      UPDATE
        ${table}
      SET
        ${set}
      FROM (
        VALUES
          ${values
            .map((row) => `(${row.map((_, i) => `?::${types[i]}`).join(', ')})`)
            .join(', ')}
      ) AS values (${columns.join(', ')})
      WHERE
        (${where})
        ${scoped.map(([column]) => `AND ${table}.${column} = ?`).join(' ')}
    `,

    [...values.flat(), ...scoped.map(([, value]) => value)],
  );

  if (params?.trx) {
    query = query.transacting(
      params.trx as Parameters<typeof query.transacting>[0],
    );
  }

  return await query;
}
export * from './sql-runner';
