import type { SessionModel } from '@deeplib/db';
import type { DataField } from '@stdlib/data';

export const invalidated: DataField<SessionModel> = {
  cacheLocally: true, // Reason: Performance (Field is used frequently)

  // A session that doesn't exist (deleted with its user) is not valid. This
  // used to be kept only by the cache, which remembered it as invalidated.
  get: ({ model }) => (model == null ? true : model.invalidated ?? false),

  columns: ['invalidated'],
};
