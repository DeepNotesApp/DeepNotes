import type { UserModel } from '@deeplib/db';
import type { DataField } from '@stdlib/data';

export const userId: DataField<UserModel> = {
  // Used to invite people, which requires being signed in
  userGettable: ({ userId }) => userId != null,

  columns: ['id'],
};
