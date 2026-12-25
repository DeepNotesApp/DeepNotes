<template>
  <CustomDialog
    ref="dialogRef"
    card-style="width: 250px"
  >
    <template #header>
      <div class="relative px-5 py-3">
        <DialogTitle
          as="div"
          class="text-xl/8 font-medium"
        >
          Accept invitation{{ pluralS(groupIds.length) }}
        </DialogTitle>
      </div>
    </template>

    <template #body>
      <div class="relative flex flex-col p-5">
        <TextField
          label="Your display name in this group"
          v-model="userName"
          :maxlength="maxNameLength"
        />

        <FreePlanNote />

        <LoadingOverlay v-if="loading" />
      </div>
    </template>

    <template #footer>
      <div class="flex flex-wrap items-center justify-end gap-2 px-5 py-3">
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
          :disable="loading"
          @click="accept()"
        />
      </div>
    </template>
  </CustomDialog>
</template>

<script setup lang="ts">
import { maxNameLength } from '@deeplib/misc';
import { pluralS } from '@stdlib/misc';
import { DialogTitle } from 'reka-ui';
import { prefillUserName } from 'src/core/self-user-name';
import { acceptJoinInvitation } from 'src/features/groups/api/join-invitations/accept';
import FreePlanNote from 'src/features/groups/FreePlanNote.vue';
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import LoadingOverlay from 'src/shared/components/LoadingOverlay.vue';
import TextField from 'src/shared/components/TextField.vue';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { onMounted, ref } from 'vue';

const props = defineProps<{
  groupIds: string[];
}>();

const dialogRef = ref() as Ref<InstanceType<typeof CustomDialog>>;

const loading = ref(true);
const userName = ref('');

onMounted(async () => {
  await prefillUserName(userName);

  loading.value = false;
});

async function accept() {
  try {
    for (const groupId of props.groupIds) {
      await acceptJoinInvitation({
        groupId,
        userName: userName.value,
      });
    }

    dialogRef.value.onDialogOK(userName.value);
  } catch (error) {
    handleError(error);
  }
}
</script>
