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
import { $quasar } from 'src/shared/utils/helpers';
import { asyncDialog, handleError } from 'src/shared/utils/misc';

async function _rotateKeys() {
  try {
    await asyncDialog({
      title: 'Rotate encryption keys',
      message: 'Are you sure you want to rotate encryption keys?',

      focus: 'cancel',

      cancel: { label: 'No', flat: true, color: 'primary' },
      ok: { label: 'Yes', flat: true, color: 'negative' },
    });

    const password = await asyncDialog<string>({
      title: 'Rotate encryption keys',
      message: 'Enter your password:',
      color: 'primary',
      prompt: {
        type: 'password',
        model: '',
        filled: true,
      },
      style: {
        maxWidth: '350px',
      },
      cancel: true,
    });

    await rotateUserKeys({ password });

    $quasar().notify({
      message: 'Encryption keys rotated successfully.',
      type: 'positive',
    });

    setTimeout(logout, 2000);
  } catch (error) {
    handleError(error);
  }
}
</script>
