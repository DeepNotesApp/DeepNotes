import { cipherContext } from '@deeplib/misc';
import type { ClientServices } from 'src/core/services';

import type { createGroupPrivateKeyrings } from './group-private-keyrings';
import { createJoinNames } from './join-names';

export const createGroupRequestNames = (
  services: ClientServices,
  deps: { groupPrivateKeyrings: ReturnType<typeof createGroupPrivateKeyrings> },
) =>
  createJoinNames(services, deps, {
    hash: 'group-join-request',
    logName: 'groupRequestNames',
    decryptOwn: (encryptedName, { groupId, userId }) =>
      services.symmetricKeyring.decrypt(encryptedName, {
        padding: true,
        associatedData: cipherContext('GroupJoinRequestUserNameForUser', {
          groupId,
          userId,
        }),
      }),
  });
