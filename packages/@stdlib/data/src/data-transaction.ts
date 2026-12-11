import { mainLogger } from '@stdlib/misc';
import type { TransactionOrKnex } from 'objection';

const moduleLogger = mainLogger.sub('data-transaction.ts');

/** A database transaction, and what to tell others once it has committed. */
export class DataTransaction {
  readonly operations: (() => unknown)[] = [];

  trx?: TransactionOrKnex;

  async commit() {
    // What was written is written: failing to announce it is only reported
    const results = await Promise.allSettled(
      this.operations.map(async (operation) => await operation()),
    );

    for (const result of results) {
      if (result.status === 'rejected') {
        moduleLogger.error('After commit: %o', result.reason);
      }
    }
  }
}
