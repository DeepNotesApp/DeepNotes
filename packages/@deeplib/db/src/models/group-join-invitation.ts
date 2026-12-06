import type { GroupRoleID } from '@deeplib/misc';
import { Model } from 'objection';

export class GroupJoinInvitationModel extends Model {
  static override tableName = 'group_join_invitations';

  static override idColumn = ['group_id', 'user_id'];

  declare group_id: string;
  declare user_id: string;

  declare inviter_id: string;

  declare role: GroupRoleID;

  declare encrypted_access_keyring: Uint8Array | null;
  declare encrypted_internal_keyring: Uint8Array;

  declare encrypted_name: Uint8Array;
  declare encrypted_name_for_user: Uint8Array;

  declare creation_date: Date;
}
