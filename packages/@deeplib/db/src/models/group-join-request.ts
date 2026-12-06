import { Model } from 'objection';

export class GroupJoinRequestModel extends Model {
  static override tableName = 'group_join_requests';

  static override idColumn = ['group_id', 'user_id'];

  declare group_id: string;
  declare user_id: string;

  declare encrypted_name: Uint8Array;
  declare encrypted_name_for_user: Uint8Array;

  declare rejected: boolean;

  declare creation_date: Date;
}
