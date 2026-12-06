<template>
  <DeepBtn
    label="Change group password"
    color="primary"
    @click="changeGroupPassword()"
  />
</template>

<script setup lang="ts">
import { $quasar } from 'src/core/helpers';
import { changeGroupPasswordProtection } from 'src/features/groups/api/password/change';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import { asyncDialog, handleError } from 'src/shared/utils/misc';
import { inject } from 'vue';

const groupId = inject<string>('groupId')!;

async function changeGroupPassword() {
  try {
    const currentGroupPassword = await asyncDialog<string>({
      title: 'Change group password',
      message: 'Enter the current group password:',
      color: 'primary',
      prompt: {
        type: 'password',
        model: '',
        filled: true,
        autocomplete: 'off',
      },
      style: {
        maxWidth: '350px',
      },
      cancel: true,
    });

    const newGroupPassword = await asyncDialog<string>({
      title: 'Change group password',
      message: 'Enter the new group password:',
      color: 'primary',
      prompt: {
        type: 'password',
        model: '',
        filled: true,
        autocomplete: 'new-password',
      },
      style: {
        maxWidth: '350px',
      },
      cancel: true,
    });

    await changeGroupPasswordProtection({
      groupId,
      currentGroupPassword,
      newGroupPassword,
    });

    $quasar().notify({
      message: 'Group password changed successfully.',
      color: 'positive',
    });
  } catch (error: any) {
    handleError(error);
  }
}
</script>
