import { Model } from 'objection';

export class PageLinkModel extends Model {
  static override tableName = 'page_links';

  static override idColumn = ['target_page_id', 'source_page_id'];

  declare target_page_id: string;
  declare source_page_id: string;

  declare last_activity_date: Date;
}
