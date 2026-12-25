<template>
  <Dialog
    ref="dialogRef"
    title="Accept join request"
    submit="Accept"
    @submit="_acceptJoinRequest()"
  >
    <SelectField
      v-model="targetRole"
      label="Role"
      :options="manageableRoles"
      placeholder="Select a role"
      hint="People on the free plan can read. Editing notes needs Pro."
    />
  </Dialog>
</template>

<script setup lang="ts">
import type { GroupRoleID } from '@deeplib/misc';
import { canManageRole } from '@deeplib/misc';
import { roles } from '@deeplib/misc';
import { useRealtimeContext } from 'src/core/realtime/context';
import { authStore } from 'src/core/stores';
import { acceptJoinRequest } from 'src/features/groups/api/join-requests/accept';
import Dialog from 'src/shared/ui/dialog/Dialog.vue';
import SelectField from 'src/shared/ui/form/SelectField.vue';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { computed, ref } from 'vue';

const props = defineProps<{
  groupId: string;
  userIds: string[];
}>();

const realtimeCtx = useRealtimeContext();

const manageableRoles = computed(() => {
  const selfGroupRole = realtimeCtx.hget(
    'group-member',
    `${props.groupId}:${authStore().userId}`,
    'role',
  );

  const result = [];

  for (const role of roles()) {
    if (canManageRole(selfGroupRole, role.id)) {
      result.push({
        value: role.id,
        label: role.name,
        description: role.description,
      });
    }
  }

  return result;
});

const dialogRef = ref() as Ref<InstanceType<typeof Dialog>>;

const targetRole = ref<GroupRoleID | null>(null);

async function _acceptJoinRequest() {
  try {
    if (targetRole.value == null) {
      throw new Error('Please select a role.');
    }

    for (const userId of props.userIds) {
      await acceptJoinRequest({
        groupId: props.groupId,
        patientId: userId,
        targetRole: targetRole.value,
      });
    }

    dialogRef.value.ok();
  } catch (error) {
    handleError(error);
  }
}
</script>
