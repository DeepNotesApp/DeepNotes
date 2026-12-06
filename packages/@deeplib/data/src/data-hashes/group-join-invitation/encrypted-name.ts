import type { GroupJoinInvitationModel } from '@deeplib/db';

import { userNameField } from '../shared/user-name-field';

export const encryptedName = userNameField<GroupJoinInvitationModel>();
