import { Model } from 'objection';

/** A request to delete an account, made by mail (see the migration) */
export class AccountDeletionModel extends Model {
  static override tableName = 'account_deletions';
  static override idColumn = 'user_id';

  declare user_id: string;

  declare code_hash: Uint8Array;
  declare code_expires_at: Date;

  /** Both null until the link in the mail was used */
  declare confirmed_at: Date | null;
  declare delete_at: Date | null;
}
