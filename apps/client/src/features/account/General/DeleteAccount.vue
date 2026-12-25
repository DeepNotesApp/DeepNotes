<template>
  <div>
    <DeepBtn
      label="Delete account"
      color="negative"
      @click="_deleteAccount()"
    />
  </div>
</template>

<script setup lang="ts">
import { sleep } from '@stdlib/misc';
import { deleteAccount } from 'src/features/account/api/delete-account';
import { logout } from 'src/features/auth/logout';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import { confirmDialog, promptDialog } from 'src/shared/ui/dialog';
import { showToast } from 'src/shared/ui/toast';
import { handleError } from 'src/shared/utils/misc';

async function _deleteAccount() {
  try {
    await confirmDialog({
      title: 'Delete account',
      message: 'Are you sure you want to delete your account?',
    });

    const password = await promptDialog({
      title: 'Delete account',
      message: 'Enter your password:',
      type: 'password',
      autocomplete: 'current-password',
    });

    await deleteAccount({ password });

    showToast({
      message: 'Account deleted successfully.',
      type: 'positive',
    });

    await sleep(2000);

    await logout();
  } catch (error) {
    handleError(error);
  }
}
</script>
