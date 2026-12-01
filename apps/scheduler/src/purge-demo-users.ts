import { deleteUser } from '@deeplib/data';
import { SessionModel, UserModel } from '@deeplib/db';

import { dataAbstraction } from './data/data-abstraction';

/** A demo account untouched for this long is considered abandoned */
export const DEMO_MAX_IDLE_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Deletes demo accounts that nobody has used for a week. Anyone can create
 * them without signing in, so without this they would pile up forever.
 *
 * A demo account counts as in use while any of its sessions was refreshed
 * recently, so one that someone is still working in is never touched.
 */
export async function purgeDemoUsers(options?: { now?: Date; limit?: number }) {
  const cutoff = new Date(
    (options?.now ?? new Date()).getTime() - DEMO_MAX_IDLE_MS,
  );

  const users = await UserModel.query()
    .where('demo', true)
    .where('creation_date', '<', cutoff)
    .whereNotExists(
      SessionModel.query()
        .whereColumn('sessions.user_id', 'users.id')
        .where('sessions.last_refresh_date', '>=', cutoff),
    )
    .orderBy('creation_date')
    .limit(options?.limit ?? 200)
    .select('id');

  let deleted = 0;
  let failed = 0;

  for (const user of users) {
    try {
      await deleteUser(dataAbstraction(), user.id);

      deleted++;
    } catch (error) {
      // One bad account must not stop the others
      failed++;

      console.error(`Failed to purge demo user ${user.id}:`, error);
    }
  }

  return { found: users.length, deleted, failed };
}
