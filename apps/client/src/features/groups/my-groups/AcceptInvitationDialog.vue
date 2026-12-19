<template>
  <CustomDialog
    ref="dialogRef"
    card-style="width: 250px"
  >
    <template #header>
      <div
        style="padding: 12px 20px"
        class="relative"
      >
        <div class="text-xl/8 font-medium">
          Accept invitation{{ pluralS(groupIds.length) }}
        </div>
      </div>
    </template>

    <template #body>
      <div
        style="
          position: relative;
          padding: 20px;
          display: flex;
          flex-direction: column;
        "
        class="relative"
      >
        <TextField
          label="Your display name in this group"
          v-model="userName"
          :maxlength="maxNameLength"
        />

        <LoadingOverlay v-if="loading" />
      </div>
    </template>

    <template #footer>
      <div
        style="padding: 12px 20px"
        class="flex flex-wrap items-center justify-end gap-2"
      >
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
import { selfUserName } from 'src/core/self-user-name';
import { acceptJoinInvitation } from 'src/features/groups/api/join-invitations/accept';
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
  userName.value = await selfUserName().getAsync();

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
