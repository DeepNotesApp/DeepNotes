<template>
  <Dialog
    ref="dialogRef"
    title="Invite member"
    submit="Send invitation"
    @submit="inviteUser()"
  >
    <TextField
      v-model="identity"
      label="User ID or Email"
      :maxlength="maxEmailLength"
    />

    <TextField
      v-model="userName"
      label="Display name"
      :maxlength="maxNameLength"
    />

    <SelectField
      v-model="role"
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
import { maxNameLength, roles } from '@deeplib/misc';
import { isNanoID, maxEmailLength, w3cEmailRegex } from '@stdlib/misc';
import { appRuntime } from 'src/core/app-runtime-state';
import { useRealtimeContext } from 'src/core/realtime/context';
import { authStore } from 'src/core/stores';
import { sendJoinInvitation } from 'src/features/groups/api/join-invitations/send';
import Dialog from 'src/shared/ui/dialog/Dialog.vue';
import SelectField from 'src/shared/ui/form/SelectField.vue';
import TextField from 'src/shared/ui/form/TextField.vue';
import { handleError } from 'src/shared/utils/misc';
import { z } from 'src/shared/utils/zod';
import type { Ref } from 'vue';
import { computed, ref } from 'vue';

const props = defineProps<{
  groupId: string;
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

const identity = ref<string>('');
const userName = ref<string>('');
const role = ref<GroupRoleID | null>(null);

async function inviteUser() {
  try {
    if (
      !z
        .string()
        .refine(isNanoID)
        .or(z.string().regex(w3cEmailRegex))
        .safeParse(identity.value).success
    ) {
      throw new Error('Invalid email or user ID.');
    }

    if (userName.value === '') {
      throw new Error('Please enter a display name.');
    }

    if (role.value == null) {
      throw new Error('Please select a role.');
    }

    let inviteeUserId;

    if (isNanoID(identity.value)) {
      inviteeUserId = identity.value;
    } else {
      inviteeUserId = await appRuntime.realtime.hget(
        'email',
        identity.value,
        'user-id',
      );
    }

    if (inviteeUserId == null) {
      throw new Error('User not found.');
    }

    await sendJoinInvitation({
      groupId: props.groupId,
      inviteeUserId,
      inviteeUserName: userName.value,
      inviteeRole: role.value,
    });

    dialogRef.value.ok();
  } catch (error) {
    handleError(error);
  }
}
</script>
