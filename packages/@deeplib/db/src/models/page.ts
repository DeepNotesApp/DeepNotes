import { Model } from 'objection';

export class PageModel extends Model {
  static override tableName = 'pages';

  declare id: string;

  declare encrypted_relative_title: Uint8Array;
  declare encrypted_absolute_title: Uint8Array;

  declare group_id: string;

  declare creation_date: Date;
  declare last_activity_date: Date;

  declare encrypted_symmetric_keyring: Uint8Array;

  declare free: boolean;

  declare next_snapshot_date: Date;
  declare next_snapshot_update_index: number;

  declare next_key_rotation_date: Date;

  declare permanent_deletion_date: Date | null;
}
