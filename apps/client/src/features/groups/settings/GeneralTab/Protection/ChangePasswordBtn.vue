<template>
  <Button
    variant="outline"
    @click="changeGroupPassword()"
  >
    Change group password
  </Button>
</template>

<script setup lang="ts">
import { changeGroupPasswordProtection } from 'src/features/groups/api/password/change';
import Button from 'src/shared/ui/button/Button.vue';
import { promptDialog } from 'src/shared/ui/dialog';
import { showToast } from 'src/shared/ui/toast';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError } from 'src/shared/utils/misc';

const groupId = injectStrict<string>('groupId');

async function changeGroupPassword() {
  try {
    const currentGroupPassword = await promptDialog({
      title: 'Change group password',
      message: 'Enter the current group password:',
      type: 'password',
      autocomplete: 'off',
    });

    const newGroupPassword = await promptDialog({
      title: 'Change group password',
      message: 'Enter the new group password:',
      type: 'password',
      autocomplete: 'new-password',
    });

    await changeGroupPasswordProtection({
      groupId,
      currentGroupPassword,
      newGroupPassword,
    });

    showToast({
      message: 'Group password changed successfully.',
      type: 'positive',
    });
  } catch (error) {
    handleError(error);
  }
}
</script>
