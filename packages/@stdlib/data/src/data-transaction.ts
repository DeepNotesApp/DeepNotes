import type { TransactionOrKnex } from 'objection';

export class DataTransaction {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- values of any shape, stored and read by name
  readonly operations: (() => PromiseLike<any>)[] = [];

  trx?: TransactionOrKnex;

  constructor(trx?: TransactionOrKnex) {
    this.trx = trx;
  }

  async commit() {
    await Promise.all(this.operations.map((operation) => operation()));
  }
}
