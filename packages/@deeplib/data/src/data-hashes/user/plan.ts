import type { UserModel } from '@deeplib/db';
import type { DataField } from '@stdlib/data';

export const plan: DataField<UserModel> = {
  notifyUpdates: true,

  userGettable: ({ userId, suffix }) => userId === suffix,

  columns: ['plan'],
};
