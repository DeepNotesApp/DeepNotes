import { Model } from 'objection';

export class DeviceModel extends Model {
  static override tableName = 'devices';

  declare id: string;

  declare user_id: string;

  declare hash: Uint8Array;

  declare trusted: boolean;
}
