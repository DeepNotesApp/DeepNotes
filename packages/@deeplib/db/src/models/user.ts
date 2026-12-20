import type { Plan } from '@deeplib/misc';
import { Model } from 'objection';

export class UserModel extends Model {
  static override tableName = 'users';

  declare id: string;

  declare encrypted_email: Uint8Array;
  declare email_hash: Uint8Array;

  declare email_verified: boolean;

  declare encrypted_rehashed_login_hash: Uint8Array;

  declare encrypted_new_email: Uint8Array | null;
  declare email_verification_code: string | null;
  declare email_verification_expiration_date: Date | null;

  declare two_factor_auth_enabled: boolean;
  declare encrypted_authenticator_secret: Uint8Array | null;
  declare encrypted_recovery_codes: Uint8Array | null;

  declare personal_group_id: string;

  declare public_keyring: Uint8Array;

  declare encrypted_private_keyring: Uint8Array;
  declare encrypted_symmetric_keyring: Uint8Array;

  declare encrypted_name: Uint8Array | null;

  declare encrypted_default_note: Uint8Array;
  declare encrypted_default_arrow: Uint8Array;

  declare starting_page_id: string;

  declare recent_page_ids: string[];
  declare recent_group_ids: string[];

  declare favorite_page_ids: string[];

  declare customer_id: string | null;
  declare plan: Plan;
  declare subscription_id: string | null;

  declare last_notification_read: number | null;

  declare num_free_pages: number;

  declare creation_date: Date;

  declare new: boolean;

  /** Where the sign-up came from: a tag in the link, and the person's own pick. Both optional */
  declare signup_ref: string | null;
  declare signup_heard_from: string | null;

  /** The test identity of the daily check of the live site: no count includes it */
  declare is_canary: boolean;
}
