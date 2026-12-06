import type { GroupRoleID } from '@deeplib/misc';
import { Model } from 'objection';

export class GroupMemberModel extends Model {
  static override tableName = 'group_members';

  static override idColumn = ['group_id', 'user_id'];

  declare group_id: string;
  declare user_id: string;

  declare role: GroupRoleID;

  declare encrypted_access_keyring: Uint8Array | null;
  declare encrypted_internal_keyring: Uint8Array;

  declare encrypted_name: Uint8Array | null;

  declare last_activity_date: Date;
}
