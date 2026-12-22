import { cipherContext } from '@deeplib/misc';
import { DataLayer } from '@stdlib/crypto';
import { groupContentKeyrings } from 'src/core/computed/graph';
import { computeGroupPasswordValues } from 'src/core/crypto';
import { pagesStore } from 'src/core/stores';
import { markRaw } from 'vue';

export async function unlockGroupContentKeyring(
  groupId: string,
  password: string,
) {
  // The password hash (Argon2) is the slow part: fetch the keyring meanwhile
  const [groupPasswordValues, fetchedKeyring] = await Promise.all([
    computeGroupPasswordValues(groupId, password),
    groupContentKeyrings()(groupId).getAsync(),
  ]);

  let groupContentKeyring = fetchedKeyring;

  if (groupContentKeyring == null) {
    throw new Error('Group content keyring was not found.');
  }

  if (groupContentKeyring.topLayer === DataLayer.Symmetric) {
    try {
      groupContentKeyring = groupContentKeyring.unwrapSymmetric(
        groupPasswordValues.passwordKey,
        {
          associatedData: cipherContext(
            'GroupContentKeyringPasswordProtection',
            { groupId },
          ),
        },
      );
    } catch {
      throw new Error('Password is incorrect.');
    }

    // Only once it proved right. Raw: a key is no state to watch inside
    pagesStore().groupPasswordKeys[groupId] = markRaw(
      groupPasswordValues.passwordKey,
    );
  }

  return groupContentKeyring;
}
