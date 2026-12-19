<template>
  <div v-if="invitationGroupsIds.length === 0">
    You have no pending group join invitations.
  </div>

  <template v-else>
    <div style="display: flex">
      <DeepBtn
        label="Select all"
        color="primary"
        :disable="finalSelectedGroupIds.length === invitationGroupsIds.length"
        @click="selectAll()"
      />

      <Gap style="width: 16px" />

      <DeepBtn
        label="Clear selection"
        color="primary"
        :disable="finalSelectedGroupIds.length === 0"
        @click="deselectAll()"
      />
    </div>

    <Gap style="height: 16px" />

    <div style="flex: 1; height: 0; display: flex">
      <div style="flex: 1">
        <Checklist
          :item-ids="groupIds"
          :selected-item-ids="baseSelectedGroupIds"
          @select="(pageId) => baseSelectedGroupIds.add(pageId)"
          @unselect="(pageId) => baseSelectedGroupIds.delete(pageId)"
          style="
            border-radius: 10px;
            padding: 0;
            overflow-y: auto;
            max-height: 100%;
            background-color: var(--secondary);
          "
        >
          <template #item="{ itemId: groupId }">
            <ListItemSection>
              <ListItemLabel>
                {{ groupNames()(groupId).get().text }}
              </ListItemLabel>
              <ListItemLabel caption>
                {{
                  rolesMap()[
                    realtimeCtx.hget(
                      'group-join-invitation',
                      `${groupId}:${authStore().userId}`,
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
          label="Go to main page"
          color="primary"
          :disable="activeGroupId == null"
          @click="goToMainPage($event as MouseEvent)"
        />

        <Gap style="height: 12px" />

        <DeepBtn
          label="Accept"
          color="positive"
          :disable="finalSelectedGroupIds.length === 0"
          @click="acceptSelectedInvitations()"
        />

        <Gap style="height: 12px" />

        <DeepBtn
          label="Reject"
          color="negative"
          :disable="finalSelectedGroupIds.length === 0"
          @click="rejectSelectedInvitations()"
        />
      </div>
    </div>
  </template>
</template>

<script setup lang="ts">
import { rolesMap } from '@deeplib/misc';
import { groupNames } from 'src/core/computed/graph';
import type { RealtimeContext } from 'src/core/realtime/context';
import { authStore } from 'src/core/stores';
import { rejectJoinInvitation } from 'src/features/groups/api/join-invitations/reject';
import AcceptInvitationDialog from 'src/features/groups/my-groups/AcceptInvitationDialog.vue';
import { usePages } from 'src/features/pages/use-pages';
import Checklist from 'src/shared/components/Checklist.vue';
import type CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import ListItemLabel from 'src/shared/components/list/ListItemLabel.vue';
import ListItemSection from 'src/shared/components/list/ListItemSection.vue';
import { runBulkAction } from 'src/shared/utils/bulk-action';
import { $quasar } from 'src/shared/utils/helpers';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { asyncDialog, handleError, isCtrlDown } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { computed, ref } from 'vue';

const pages = usePages();

const dialog = injectStrict<Ref<InstanceType<typeof CustomDialog>>>('dialog');

const groupIds = injectStrict<Ref<string[]>>('groupIds');

const realtimeCtx = injectStrict<RealtimeContext>('realtimeCtx');

const invitationGroupsIds = computed(() =>
  groupIds.value.filter(
    (groupId) =>
      realtimeCtx.hget('group', groupId, 'permanent-deletion-date') == null &&
      !!realtimeCtx.hget(
        'group-join-invitation',
        `${groupId}:${authStore().userId}`,
        'exists',
      ),
  ),
);

const baseSelectedGroupIds = ref(new Set<string>());

const finalSelectedGroupIds = computed(() =>
  invitationGroupsIds.value.filter((groupId) =>
    baseSelectedGroupIds.value.has(groupId),
  ),
);

const activeGroupId = computed(() => {
  if (finalSelectedGroupIds.value.length !== 1) {
    return null;
  }

  return finalSelectedGroupIds.value[0];
});

function selectAll() {
  for (const groupId of invitationGroupsIds.value) {
    baseSelectedGroupIds.value.add(groupId);
  }
}
function deselectAll() {
  for (const groupId of invitationGroupsIds.value) {
    baseSelectedGroupIds.value.delete(groupId);
  }
}

async function acceptSelectedInvitations() {
  $quasar().dialog({
    component: AcceptInvitationDialog,

    componentProps: {
      groupIds: groupIds.value,
    },
  });
}
async function rejectSelectedInvitations() {
  try {
    await asyncDialog({
      title: 'Reject invitation(s)',
      message: 'Are you sure you want to reject the selected join invitations?',

      focus: 'cancel',

      cancel: { label: 'No', flat: true, color: 'primary' },
      ok: { label: 'Yes', flat: true, color: 'negative' },
    });

    await runBulkAction(
      finalSelectedGroupIds.value.slice(),
      async (groupId) => {
        await rejectJoinInvitation({ groupId });
      },
      {
        noun: 'join invitation',
        verb: 'reject',
        past: 'rejected',
        progress: 'Rejecting join invitations...',
      },
      $quasar().notify,
    );

    baseSelectedGroupIds.value.clear();
  } catch (error) {
    handleError(error);
  }
}

async function goToMainPage(event: MouseEvent) {
  const groupId = activeGroupId.value;

  if (groupId == null) {
    return;
  }

  await pages.goToGroup(groupId, {
    openInNewTab: isCtrlDown(event),
  });

  dialog.value.onDialogOK();
}
</script>
