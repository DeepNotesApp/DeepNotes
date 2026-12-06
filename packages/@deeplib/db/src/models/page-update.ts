import { Model } from 'objection';

export class PageUpdateModel extends Model {
  static override tableName = 'page_updates';

  static override idColumn = ['page_id', 'index'];

  declare page_id: string;

  /** A bigint: written as a number, read back as text. */
  declare index: number | string;

  declare encrypted_data: Uint8Array;
}
