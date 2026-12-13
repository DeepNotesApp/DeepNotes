import type { UserModel } from '@deeplib/db';
import type { DataField } from '@stdlib/data';

export const encryptedDefaultArrow: DataField<UserModel> = {
  userGettable: ({ userId, suffix }) => userId === suffix,
  valueType: 'bytes',
  userSettable: ({ userId, suffix }) => userId === suffix,

  columns: ['encrypted_default_arrow'],
};
