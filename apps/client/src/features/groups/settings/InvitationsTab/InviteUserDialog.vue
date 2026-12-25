<template>
  <CustomDialog ref="dialogRef">
    <template #header>
      <div class="relative px-5 py-3">
        <DialogTitle
          as="div"
          class="text-xl/8 font-medium"
          >Invite user</DialogTitle
        >
      </div>
    </template>

    <template #body>
      <div class="relative p-5">
        <TextField
          label="User ID or Email"
          dense
          v-model="identity"
          :maxlength="maxEmailLength"
        />

        <Gap class="h-4" />

        <TextField
          label="Display name"
          dense
          v-model="userName"
          :maxlength="maxNameLength"
        />

        <Gap class="h-4" />

        <SelectField
          :options="manageableRoles"
          placeholder="(Select a role)"
          dense
          v-model="role"
        />

        <div class="pt-3 text-[0.8125rem] leading-snug text-muted-foreground">
          People on the free plan can read. Editing notes needs Pro.
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex flex-wrap items-center justify-end gap-2 p-2">
        <DeepBtn
          flat
          label="Cancel"
          color="primary"
          @click="dialogRef.onDialogCancel()"
        />

        <DeepBtn
          label="Ok"
          type="submit"
          flat
          color="primary"
          @click.prevent="inviteUser()"
        />
      </div>
    </template>
  </CustomDialog>
</template>

<script setup lang="ts">
import type { GroupRoleID } from '@deeplib/misc';
import { canManageRole } from '@deeplib/misc';
import { maxNameLength, roles } from '@deeplib/misc';
import { isNanoID, maxEmailLength, w3cEmailRegex } from '@stdlib/misc';
import { DialogTitle } from 'reka-ui';
import { appRuntime } from 'src/core/app-runtime-state';
import { useRealtimeContext } from 'src/core/realtime/context';
import { authStore } from 'src/core/stores';
import { sendJoinInvitation } from 'src/features/groups/api/join-invitations/send';
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import SelectField from 'src/shared/components/SelectField.vue';
import TextField from 'src/shared/components/TextField.vue';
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

const dialogRef = ref() as Ref<InstanceType<typeof CustomDialog>>;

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

    dialogRef.value.onDialogOK();
  } catch (error) {
    handleError(error);
  }
}
</script>
