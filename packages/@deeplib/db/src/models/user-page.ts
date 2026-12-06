import { Model } from 'objection';

export class UserPageModel extends Model {
  static override tableName = 'users_pages';

  static override idColumn = ['user_id', 'page_id'];

  declare user_id: string;
  declare page_id: string;

  declare last_parent_id: string | null;
}
