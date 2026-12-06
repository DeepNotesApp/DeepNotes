import type { UserModel } from '@deeplib/db';
import type { DataField } from '@stdlib/data';
import { required } from '@stdlib/misc';

import { decryptUserEmail, encryptUserEmail } from '../../emails';

export const email: DataField<UserModel> = {
  notifyUpdates: true,

  userGettable: ({ userId, suffix }) => userId === suffix,

  columns: ['encrypted_email'],

  get: ({ model }) =>
    decryptUserEmail(
      required(model?.encrypted_email, 'the encrypted email of the user'),
    ),
  set: ({ model, value }) => (model.encrypted_email = encryptUserEmail(value)),
};
