<template>
  <div>
    <DeepBtn
      label="Rotate encryption keys"
      color="primary"
      delay
      @click.prevent="_rotateKeys()"
    />
  </div>
</template>

<script setup lang="ts">
import { rotateUserKeys } from 'src/features/account/api/rotate-keys';
import { logout } from 'src/features/auth/logout';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import { confirmDialog, promptDialog } from 'src/shared/ui/dialog';
import { showToast } from 'src/shared/ui/toast';
import { handleError } from 'src/shared/utils/misc';

async function _rotateKeys() {
  try {
    await confirmDialog({
      title: 'Rotate encryption keys',
      message: 'Are you sure you want to rotate encryption keys?',
    });

    const password = await promptDialog({
      title: 'Rotate encryption keys',
      message: 'Enter your password:',
      type: 'password',
    });

    await rotateUserKeys({ password });

    showToast({
      message: 'Encryption keys rotated successfully.',
      type: 'positive',
    });

    setTimeout(logout, 2000);
  } catch (error) {
    handleError(error);
  }
}
</script>
