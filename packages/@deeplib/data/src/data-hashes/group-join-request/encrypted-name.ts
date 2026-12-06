import type { GroupJoinRequestModel } from '@deeplib/db';

import { userNameField } from '../shared/user-name-field';

export const encryptedName = userNameField<GroupJoinRequestModel>();
