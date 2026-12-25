<template>
  <Dialog
    ref="dialogRef"
    title="Request access"
    :loading="loading"
    submit="Send request"
    @submit="_sendJoinRequest()"
  >
    <TextField
      v-model="userName"
      label="Your display name in this group"
      :maxlength="maxNameLength"
    />

    <FreePlanNote />
  </Dialog>
</template>

<script setup lang="ts">
import { maxNameLength } from '@deeplib/misc';
import { prefillUserName } from 'src/core/self-user-name';
import { sendJoinRequest } from 'src/features/groups/api/join-requests/send';
import FreePlanNote from 'src/features/groups/FreePlanNote.vue';
import Dialog from 'src/shared/ui/dialog/Dialog.vue';
import TextField from 'src/shared/ui/form/TextField.vue';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { onMounted, ref } from 'vue';

const props = defineProps<{
  groupId: string;
}>();

const dialogRef = ref() as Ref<InstanceType<typeof Dialog>>;

const loading = ref(true);

const userName = ref('');

onMounted(async () => {
  await prefillUserName(userName);

  loading.value = false;
});

async function _sendJoinRequest() {
  try {
    await sendJoinRequest({
      groupId: props.groupId,

      userName: userName.value,
    });

    dialogRef.value.ok();
  } catch (error) {
    handleError(error);
  }
}
</script>
