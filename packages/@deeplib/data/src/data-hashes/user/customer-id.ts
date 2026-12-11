import type { UserModel } from '@deeplib/db';
import type { DataField } from '@stdlib/data';

export const customerId: DataField<UserModel> = {
  columns: ['customer_id'],
};
