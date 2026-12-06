import { Model } from 'objection';

export class UserNotificationModel extends Model {
  static override tableName = 'users_notifications';

  static override idColumn = ['user_id', 'notification_id'];

  declare user_id: string;
  declare notification_id: number;

  declare encrypted_symmetric_key: Uint8Array;
}
