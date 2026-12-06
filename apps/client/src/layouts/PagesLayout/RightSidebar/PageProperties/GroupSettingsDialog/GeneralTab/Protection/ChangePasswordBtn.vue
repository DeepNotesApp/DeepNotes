<template>
  <DeepBtn
    label="Change group password"
    color="primary"
    @click="changeGroupPassword()"
  />
</template>

<script setup lang="ts">
import { changeGroupPasswordProtection } from 'src/code/areas/api-interface/groups/password/change';
import { $quasar } from 'src/code/helpers';
import { asyncDialog, handleError } from 'src/code/utils/misc';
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
        attrs: { autocomplete: 'off' },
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
        attrs: { autocomplete: 'new-password' },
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
