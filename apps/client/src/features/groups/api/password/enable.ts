import { cipherContext } from '@deeplib/misc';
import { DataLayer } from '@stdlib/crypto';
import { groupAccessKeyrings } from 'src/core/computed/graph';
import { groupContentKeyrings } from 'src/core/computed/graph';
import { computeGroupPasswordValues } from 'src/core/crypto';
import { trpcClient } from 'src/core/trpc';

export async function enableGroupPasswordProtection(input: {
  groupId: string;
  groupPassword: string;
}) {
  // Get group content keyring

  let groupContentKeyring = await groupContentKeyrings()(
    input.groupId,
  ).getAsync();

  if (groupContentKeyring == null) {
    throw new Error('Group keyring not found.');
  }

  if (groupContentKeyring.topLayer !== DataLayer.Raw) {
    throw new Error('Invalid group content keyring.');
  }

  // Password protect group keyring

  const groupPasswordValues = await computeGroupPasswordValues(
    input.groupId,
    input.groupPassword,
  );

  groupContentKeyring = groupContentKeyring.wrapSymmetric(
    groupPasswordValues.passwordKey,
    {
      associatedData: cipherContext('GroupContentKeyringPasswordProtection', {
        groupId: input.groupId,
      }),
    },
  );

  // Wrap content keyring with group keyring

  const accessKeyring = await groupAccessKeyrings()(input.groupId).getAsync();

  if (accessKeyring?.topLayer !== DataLayer.Raw) {
    throw new Error('Invalid group keyring.');
  }

  groupContentKeyring = groupContentKeyring.wrapSymmetric(accessKeyring, {
    associatedData: cipherContext('GroupContentKeyring', {
      groupId: input.groupId,
    }),
  });

  // Send password enable request

  await trpcClient.groups.password.enable.mutate({
    groupId: input.groupId,

    groupPasswordHash: groupPasswordValues.passwordHash,

    groupEncryptedContentKeyring: groupContentKeyring.wrappedValue,
  });
}
