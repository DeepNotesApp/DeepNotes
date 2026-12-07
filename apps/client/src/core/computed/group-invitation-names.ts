import type { ClientServices } from 'src/core/services';

import type { createGroupPrivateKeyrings } from './group-private-keyrings';
import { createJoinNames } from './join-names';

export const createGroupInvitationNames = (
  services: ClientServices,
  deps: { groupPrivateKeyrings: ReturnType<typeof createGroupPrivateKeyrings> },
) =>
  createJoinNames(services, deps, {
    hash: 'group-join-invitation',
    logName: 'groupInvitationNames',
    decryptOwn: (encryptedName) =>
      services.keyPair.decrypt(encryptedName, { padding: true }),
  });
