import { Model } from 'objection';

export class SessionModel extends Model {
  static override tableName = 'sessions';

  declare id: string;

  declare user_id: string;
  declare device_id: string;

  declare encryption_key: Uint8Array;

  declare refresh_code: string;

  /** What the last refresh replaced, and which attempt asked for it */
  declare previous_refresh_code: string | null;
  declare previous_encryption_key: Uint8Array | null;
  declare refresh_attempt_hash: Uint8Array | null;

  declare invalidated: boolean;

  declare creation_date: Date;
  declare last_refresh_date: Date;
  declare expiration_date: Date;
}
