import { Model } from 'objection';

export class PageUpdateModel extends Model {
  static override tableName = 'page_updates';

  static override idColumn = ['page_id', 'index'];

  declare page_id: string;

  declare index: number;

  declare encrypted_data: Uint8Array;
}
