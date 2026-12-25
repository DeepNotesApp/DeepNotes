<template>
  <Dialog
    ref="dialogRef"
    :title="`Accept invitation${pluralS(groupIds.length)}`"
    :loading="loading"
    submit="Accept"
    @submit="accept()"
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
import { pluralS } from '@stdlib/misc';
import { prefillUserName } from 'src/core/self-user-name';
import { acceptJoinInvitation } from 'src/features/groups/api/join-invitations/accept';
import FreePlanNote from 'src/features/groups/FreePlanNote.vue';
import Dialog from 'src/shared/ui/dialog/Dialog.vue';
import TextField from 'src/shared/ui/form/TextField.vue';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { onMounted, ref } from 'vue';

const props = defineProps<{
  groupIds: string[];
}>();

const dialogRef = ref() as Ref<InstanceType<typeof Dialog>>;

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

    dialogRef.value.ok(userName.value);
  } catch (error) {
    handleError(error);
  }
}
</script>
