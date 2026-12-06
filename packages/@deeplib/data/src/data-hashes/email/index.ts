import { validateDataHash } from '@stdlib/data/src/universal';

import { hashUserEmail } from '../../emails';
import { serverModel } from '../../server-model';
import { userId } from './user-id';

const UserModel = serverModel(async () =>
  process.env.CLIENT ? null : (await import('@deeplib/db')).UserModel,
);

export const email = validateDataHash({
  model: UserModel,

  get: async ({ suffix: email, columns, trx }) =>
    await (
      await UserModel()
    )
      .query(trx)
      .where('email_hash', Buffer.from(hashUserEmail(email)))
      .select(columns)
      .first(),

  fields: {
    'user-id': userId,
  },
});
