import type { PageSnapshotType } from '@deeplib/misc';
import { Model } from 'objection';

export class PageSnapshotModel extends Model {
  static override tableName = 'page_snapshots';

  static override idColumn = ['id'];

  declare id: string;

  declare page_id: string;

  declare creation_date: Date;

  declare author_id: string;

  declare encrypted_symmetric_key: Uint8Array;
  declare encrypted_data: Uint8Array;

  declare type: PageSnapshotType;
}
