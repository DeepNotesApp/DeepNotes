import type { SessionModel } from '@deeplib/db';
import type { DataField } from '@stdlib/data';

export const userId: DataField<SessionModel> = {
  userGettable: () => true,

  columns: ['user_id'],
};
