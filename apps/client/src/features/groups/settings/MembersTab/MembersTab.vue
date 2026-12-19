<template>
  <div style="display: flex">
    <DeepBtn
      label="Select all"
      color="primary"
      :disable="finalSelectedUserIds.length === membersUserIds.length"
      @click="selectAll()"
    />

    <Gap style="width: 16px" />

    <DeepBtn
      label="Clear selection"
      color="primary"
      :disable="finalSelectedUserIds.length === 0"
      @click="deselectAll()"
    />
  </div>

  <Gap style="height: 16px" />

  <div style="flex: 1; height: 0; display: flex">
    <div style="flex: 1">
      <Checklist
        :item-ids="membersUserIds"
        :selected-item-ids="baseSelectedUserIds"
        @select="(pageId) => baseSelectedUserIds.add(pageId)"
        @unselect="(pageId) => baseSelectedUserIds.delete(pageId)"
        style="
          border-radius: 10px;
          padding: 0;
          overflow-y: auto;
          max-height: 100%;
          background-color: var(--secondary);
        "
      >
        <template #item="{ itemId: userId }">
          <ListItemSection>
            <ListItemLabel>
              {{ groupMemberNames()(`${groupId}:${userId}`).get().text }}
              <span
                v-if="authStore().userId === userId"
                style="color: var(--muted-foreground)"
                >(You)</span
              >
            </ListItemLabel>

            <ListItemLabel caption>
              {{
                rolesMap()[
                  realtimeCtx.hget(
                    'group-member',
                    `${groupId}:${userId}`,
                    'role',
                  )
                ]?.name
              }}
            </ListItemLabel>
          </ListItemSection>
        </template>
      </Checklist>
    </div>

    <Gap style="width: 16px" />

    <div
      style="flex: none; width: 200px; display: flex; flex-direction: column"
    >
      <DeepBtn
        label="Show user details"
        color="primary"
        :disable="finalSelectedUserIds.length !== 1"
        @click="
          $q.dialog({
            component: GroupMemberDetailsDialog,

            componentProps: {
              groupId: groupId,
              userId: finalSelectedUserIds[0],
            },
          })
        "
      />

      <Gap style="height: 16px" />

      <DeepBtn
        label="Change role"
        color="secondary"
        :disable="!canManageSelected"
        @click="
          $q.dialog({
            component: ChangeRoleDialog,

            componentProps: {
              groupId,
              userIds: finalSelectedUserIds,
            },
          })
        "
      />

      <Gap style="height: 16px" />

      <DeepBtn
        label="Remove"
        color="negative"
        :disable="
          finalSelectedUserIds[0] !== authStore().userId && !canManageSelected
        "
        @click="removeSelectedUsers()"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { canManageRole, rolesMap } from '@deeplib/misc';
import { pluralS } from '@stdlib/misc';
import type { QNotifyUpdateOptions } from 'quasar';
import { groupMemberNames } from 'src/core/computed/graph';
import type { RealtimeContext } from 'src/core/realtime/context';
import { authStore, pagesStore } from 'src/core/stores';
import { rotateGroupKeys } from 'src/features/groups/api/key-rotation';
import { removeGroupUser } from 'src/features/groups/api/remove-user';
import Checklist from 'src/shared/components/Checklist.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import ListItemLabel from 'src/shared/components/list/ListItemLabel.vue';
import ListItemSection from 'src/shared/components/list/ListItemSection.vue';
import { $quasar } from 'src/shared/utils/helpers';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { asyncDialog, handleError } from 'src/shared/utils/misc';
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

function selectAll() {
  for (const userId of membersUserIds.value) {
    baseSelectedUserIds.value.add(userId);
  }
}
function deselectAll() {
  for (const userId of membersUserIds.value) {
    baseSelectedUserIds.value.delete(userId);
  }
}

async function removeSelectedUsers() {
  let notif: ReturnType<ReturnType<typeof $quasar>['notify']> | undefined;

  try {
    await asyncDialog({
      title: 'Remove users',
      message: `Are you sure you want to remove ${
        finalSelectedUserIds.value.length
      } user${pluralS(finalSelectedUserIds.value.length)} from the group?`,

      focus: 'cancel',

      cancel: { label: 'No', flat: true, color: 'primary' },
      ok: { label: 'Yes', flat: true, color: 'negative' },
    });

    notif = $quasar().notify({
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

    let notifUpdateOptions: QNotifyUpdateOptions = {
      timeout: undefined,
      caption: undefined,
    };

    if (rotationFailed) {
      notifUpdateOptions = {
        ...notifUpdateOptions,
        message: `${numSuccess > 0 ? numSuccess : 'No'} user${
          numSuccess === 1 ? ' was' : 's were'
        } removed, but the group keys were NOT rotated, so the removed users can still read what they could before.<br/>Retry with General &gt; Rotate encryption keys.`,
        color: 'warning',
        html: true,
        timeout: 0,
        actions: [{ label: 'Dismiss', color: 'white' }],
      };
    } else if (numFailed === 0) {
      notifUpdateOptions = {
        ...notifUpdateOptions,
        message: `User${pluralS(numSuccess)} removed successfully.`,
        color: 'positive',
      };
    } else {
      notifUpdateOptions = {
        ...notifUpdateOptions,
        message: `${numSuccess > 0 ? numSuccess : 'No'} user${
          numSuccess === 1 ? ' was' : 's were'
        } removed successfully.<br/>Failed to remove ${numFailed} user${pluralS(
          numFailed,
        )}.`,
        color: 'negative',
        html: true,
      };
    }

    notif(notifUpdateOptions);
  } catch (error) {
    notif?.({ timeout: 1, caption: undefined });

    handleError(error);
  }
}
</script>
