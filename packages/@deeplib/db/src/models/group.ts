import { Model } from 'objection';

export class GroupModel extends Model {
  static override tableName = 'groups';

  declare id: string;

  declare encrypted_name: Uint8Array;

  declare main_page_id: string;

  declare user_id: string | null;

  declare encrypted_rehashed_password_hash: Uint8Array | null;

  declare access_keyring: Uint8Array | null;
  declare encrypted_content_keyring: Uint8Array;

  declare public_keyring: Uint8Array;
  declare encrypted_private_keyring: Uint8Array;

  declare permanent_deletion_date: Date | null;

  declare are_join_requests_allowed: boolean;
}
