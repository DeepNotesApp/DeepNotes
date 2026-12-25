<template>
  <SelectionList
    :item-ids="membersUserIds"
    :selected="baseSelectedUserIds"
    empty="No members."
  >
    <template #item="{ itemId }">
      <ListItemSection>
        <ListItemLabel>
          {{ groupMemberNames()(`${groupId}:${itemId}`).get().text }}
          <span
            v-if="authStore().userId === itemId"
            class="text-muted-foreground"
            >(You)</span
          >
        </ListItemLabel>
        <ListItemLabel caption>
          {{
            rolesMap()[
              realtimeCtx.hget('group-member', `${groupId}:${itemId}`, 'role')
            ]?.name
          }}
        </ListItemLabel>
      </ListItemSection>
    </template>

    <template #actions>
      <Button
        variant="outline"
        :disabled="!canManageSelected"
        @click="
          openDialog(ChangeRoleDialog, {
            groupId,
            userIds: finalSelectedUserIds,
          })
        "
      >
        Change role
      </Button>
      <Button
        variant="outline"
        :disabled="finalSelectedUserIds.length !== 1"
        @click="
          openDialog(GroupMemberDetailsDialog, {
            groupId,
            userId: finalSelectedUserIds[0],
          })
        "
      >
        User details
      </Button>
      <Button
        variant="destructive-outline"
        :disabled="
          finalSelectedUserIds[0] !== authStore().userId && !canManageSelected
        "
        @click="removeSelectedUsers()"
      >
        Remove
      </Button>
    </template>
  </SelectionList>
</template>

<script setup lang="ts">
import { canManageRole, rolesMap } from '@deeplib/misc';
import { pluralS } from '@stdlib/misc';
import { groupMemberNames } from 'src/core/computed/graph';
import type { RealtimeContext } from 'src/core/realtime/context';
import { authStore, pagesStore } from 'src/core/stores';
import { rotateGroupKeys } from 'src/features/groups/api/key-rotation';
import { removeGroupUser } from 'src/features/groups/api/remove-user';
import Button from 'src/shared/ui/button/Button.vue';
import { confirmDialog, openDialog } from 'src/shared/ui/dialog';
import ListItemLabel from 'src/shared/ui/list/ListItemLabel.vue';
import ListItemSection from 'src/shared/ui/list/ListItemSection.vue';
import SelectionList from 'src/shared/ui/list/SelectionList.vue';
import type { ToastOptions, UpdateToast } from 'src/shared/ui/toast';
import { showToast } from 'src/shared/ui/toast';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError } from 'src/shared/utils/misc';
import { computed, ref } from 'vue';

import GroupMemberDetailsDialog from '../GroupMemberDetailsDialog.vue';
import ChangeRoleDialog from './ChangeRoleDialog.vue';

const groupId = injectStrict<string>('groupId');

const realtimeCtx = injectStrict<RealtimeContext>('realtimeCtx');

const membersUserIds = computed(() => {
  const userIds = Array.from(pagesStore().groups[groupId]?.userIds ?? []);

  const membersUserIds = userIds.filter((groupMemberId) =>
    realtimeCtx.hget('group-member', `${groupId}:${groupMemberId}`, 'exists'),
  );

  membersUserIds.sort((memberAUserId, memberBUserId) => {
    const memberAGroupRole = realtimeCtx.hget(
      'group-member',
      `${groupId}:${memberAUserId}`,
      'role',
    );
    const memberBGroupRole = realtimeCtx.hget(
      'group-member',
      `${groupId}:${memberBUserId}`,
      'role',
    );

    const memberAGroupRoleRank = rolesMap()[memberAGroupRole]?.rank ?? 0;
    const memberBGroupRoleRank = rolesMap()[memberBGroupRole]?.rank ?? 0;

    return memberBGroupRoleRank - memberAGroupRoleRank;
  });

  return membersUserIds;
});

const baseSelectedUserIds = ref(new Set<string>());

const finalSelectedUserIds = computed(() =>
  membersUserIds.value.filter((userId) =>
    baseSelectedUserIds.value.has(userId),
  ),
);

const canManageSelected = computed(() => {
  if (finalSelectedUserIds.value.length === 0) {
    return false;
  }

  const selfGroupRole = realtimeCtx.hget(
    'group-member',
    `${groupId}:${authStore().userId}`,
    'role',
  );

  for (const selectedUserId of finalSelectedUserIds.value) {
    const selectedUserGroupRole = realtimeCtx.hget(
      'group-member',
      `${groupId}:${selectedUserId}`,
      'role',
    );

    if (!canManageRole(selfGroupRole, selectedUserGroupRole)) {
      return false;
    }
  }

  return true;
});

async function removeSelectedUsers() {
  let notif: UpdateToast | undefined;

  try {
    await confirmDialog({
      title: 'Remove users',
      message: `Are you sure you want to remove ${
        finalSelectedUserIds.value.length
      } user${pluralS(finalSelectedUserIds.value.length)} from the group?`,
      confirm: 'Remove',
      danger: true,
    });

    notif = showToast({
      group: false,
      timeout: 0,
      message: 'Removing users...',
    });

    const selectedUserIds = finalSelectedUserIds.value.filter(
      (userId) => userId !== authStore().userId,
    );

    let numSuccess = 0;
    let numFailed = 0;

    for (const [index, userId] of selectedUserIds.entries()) {
      try {
        notif({
          caption: `${index} of ${selectedUserIds.length}`,
        });

        await removeGroupUser({
          groupId,
          patientId: userId,
        });

        numSuccess++;
      } catch {
        numFailed++;
      }
    }

    // The removed users still hold the old keys until the rotation succeeds,
    // so a failure must be told, not just logged
    let rotationFailed = false;

    if (canManageSelected.value) {
      try {
        await rotateGroupKeys({ groupId });
      } catch (error) {
        rotationFailed = true;

        handleError(error);
      }
    }

    if (finalSelectedUserIds.value.includes(authStore().userId)) {
      await removeGroupUser({
        groupId,
        patientId: authStore().userId,
      });

      numSuccess++;
    }

    baseSelectedUserIds.value.clear();

    let notifUpdateOptions: Partial<ToastOptions> = {
      timeout: undefined,
      caption: undefined,
    };

    if (rotationFailed) {
      notifUpdateOptions = {
        ...notifUpdateOptions,
        message: `${numSuccess > 0 ? numSuccess : 'No'} user${
          numSuccess === 1 ? ' was' : 's were'
        } removed, but the group keys were NOT rotated, so the removed users can still read what they could before.\nRetry with General > Rotate encryption keys.`,
        type: 'warning',
        timeout: 0,
        actions: [{ label: 'Dismiss' }],
      };
    } else if (numFailed === 0) {
      notifUpdateOptions = {
        ...notifUpdateOptions,
        message: `User${pluralS(numSuccess)} removed successfully.`,
        type: 'positive',
      };
    } else {
      notifUpdateOptions = {
        ...notifUpdateOptions,
        message: `${numSuccess > 0 ? numSuccess : 'No'} user${
          numSuccess === 1 ? ' was' : 's were'
        } removed successfully.\nFailed to remove ${numFailed} user${pluralS(
          numFailed,
        )}.`,
        type: 'negative',
      };
    }

    notif(notifUpdateOptions);
  } catch (error) {
    notif?.({ timeout: 1, caption: undefined });

    handleError(error);
  }
}
</script>
