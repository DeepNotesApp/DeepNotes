import type { TransactionOrKnex } from 'objection';

export class DataTransaction {
  readonly operations: (() => PromiseLike<any>)[] = [];

  trx?: TransactionOrKnex;

  constructor(trx?: TransactionOrKnex) {
    this.trx = trx;
  }

  async commit() {
    await Promise.all(this.operations.map((operation) => operation()));
  }
}
