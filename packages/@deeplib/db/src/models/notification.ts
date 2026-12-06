import { Model } from 'objection';

export class NotificationModel extends Model {
  static override tableName = 'notifications';

  declare id: number;

  declare type: string;

  declare encrypted_content: Uint8Array;

  declare datetime: Date;
}
