import { cipherContext } from '@deeplib/misc';
import { bytesToText, textToBytes } from '@stdlib/misc';
import { createSmartComputedDict } from '@stdlib/vue';
import type { ClientServices } from 'src/core/services';
import { mainLogger } from 'src/shared/utils/logger';

import type { createGroupAccessKeyrings } from './group-access-keyrings';

const _getLogger = mainLogger.sub('groupNames.get');
const _setLogger = mainLogger.sub('groupNames.set');

export const createGroupNames = (
  services: ClientServices,
  deps: { groupAccessKeyrings: ReturnType<typeof createGroupAccessKeyrings> },
) =>
  createSmartComputedDict<
    string,
    {
      text: string;
      status: 'unknown' | 'encrypted' | 'success';
    },
    string
  >({
    get: async (groupId) => {
      if (groupId == null) {
        _getLogger.info('No valid group ID');

        return { status: 'unknown', text: '[Unknown group]' };
      }

      if (groupId === services.personalGroupId) {
        return { status: 'success', text: 'Personal group' };
      }

      const groupPermanentDeletionDate = services.realtime.globalCtx.hget(
        'group',
        groupId,
        'permanent-deletion-date',
      );

      if (
        groupPermanentDeletionDate != null &&
        groupPermanentDeletionDate < new Date()
      ) {
        _getLogger.info(`${groupId}: Group is permanently deleted`);

        return { status: 'unknown', text: `[Group ${groupId}]` };
      }

      const [accessKeyring, groupEncryptedName] = await Promise.all([
        deps.groupAccessKeyrings(groupId).getAsync(),

        services.realtime.globalCtx.hgetAsync(
          'group',
          groupId,
          'encrypted-name',
        ),
      ]);

      if (accessKeyring?.topLayer == null) {
        _getLogger.info(`${groupId}: No valid keyring found`);

        return { status: 'encrypted', text: `[Group ${groupId}]` };
      }

      if (groupEncryptedName == null) {
        _getLogger.info(`${groupId}: No valid encrypted group name received`);

        return { status: 'encrypted', text: `[Group ${groupId}]` };
      }

      try {
        const groupName = bytesToText(
          accessKeyring.decrypt(groupEncryptedName, {
            padding: true,
            associatedData: cipherContext('GroupName', { groupId }),
          }),
        );

        _getLogger.info(`${groupId}: ${groupName}`);

        return { status: 'success', text: groupName };
      } catch (error) {
        _getLogger.info(`${groupId}: Failed to decrypt group name`);

        return { status: 'success', text: `[Group ${groupId}]` };
      }
    },
    set: async (groupId, value: string) => {
      if (groupId == null) {
        _setLogger.info(`${groupId}: No valid group ID`);
        return;
      }

      const accessKeyring = await deps.groupAccessKeyrings(groupId).getAsync();

      if (accessKeyring == null) {
        _setLogger.info(`${groupId}: No valid keyring found`);
        return;
      }

      const groupEncryptedName = accessKeyring.encrypt(textToBytes(value), {
        padding: true,
        associatedData: cipherContext('GroupName', { groupId }),
      });

      services.realtime.hset(
        'group',
        groupId,
        'encrypted-name',
        groupEncryptedName,
      );

      _setLogger.info(`${groupId}: ${value}`);
    },

    initialValue: { status: 'unknown', text: '[Unknown group]' },
  });
