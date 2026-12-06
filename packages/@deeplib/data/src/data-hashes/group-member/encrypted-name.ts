import type { GroupMemberModel } from '@deeplib/db';

import { userNameField } from '../shared/user-name-field';

export const encryptedName = userNameField<GroupMemberModel>();
