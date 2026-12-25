<template>
  <form
    class="grid gap-4"
    @submit.prevent
  >
    <HiddenUsername
      :value="
        appRuntime.realtime.globalCtx.hget('user', authStore().userId, 'email')
      "
    />

    <PasswordField
      v-model="oldPassword"
      label="Old password"
      name="current-password"
      autocomplete="current-password"
    />

    <PasswordField
      v-model="newPassword"
      label="New password"
      name="new-password"
      autocomplete="new-password"
      strength
    />

    <PasswordField
      v-model="confirmNewPassword"
      label="Confirm new password"
      name="confirm-new-password"
      autocomplete="new-password"
    />

    <div>
      <Button
        type="submit"
        delay
        @click="_changePassword()"
      >
        Change password
      </Button>
    </div>
  </form>
</template>

<script setup lang="ts">
import { appRuntime } from 'src/core/app-runtime-state';
import { authStore } from 'src/core/stores';
import { changePassword } from 'src/features/account/api/change-password';
import { logout } from 'src/features/auth/logout';
import Button from 'src/shared/ui/button/Button.vue';
import { confirmDialog } from 'src/shared/ui/dialog';
import HiddenUsername from 'src/shared/ui/form/HiddenUsername.vue';
import PasswordField from 'src/shared/ui/form/PasswordField.vue';
import { showToast } from 'src/shared/ui/toast';
import { handleError } from 'src/shared/utils/misc';
import { zxcvbn } from 'src/shared/utils/zxcvbn';
import { ref } from 'vue';

// Change password

const oldPassword = ref('');
const newPassword = ref('');
const confirmNewPassword = ref('');

async function _changePassword() {
  try {
    if (newPassword.value === oldPassword.value) {
      throw new Error('New password must be different than old password.');
    }

    if (newPassword.value !== confirmNewPassword.value) {
      throw new Error('New passwords do not match.');
    }

    // Check password strength

    const zxcvbnResult = await zxcvbn(newPassword.value);

    if (zxcvbnResult.score <= 1) {
      showToast({
        message: 'Password is too weak.\nPlease use a stronger password.',
        type: 'negative',
      });

      return;
    }

    if (zxcvbnResult.score <= 2) {
      await confirmDialog({
        title: 'Weak password',
        message:
          'Your password is relatively weak.\nAre you sure you want to continue?',
        confirm: 'Use it anyway',
      });
    }

    await confirmDialog({
      title: 'Change password',
      message:
        'Are you sure you want to change password?\n\nNote: This action will log you out of all devices.',
      confirm: 'Change password',
    });

    await changePassword({
      oldPassword: oldPassword.value,
      newPassword: newPassword.value,
    });

    showToast({
      message: 'Password changed successfully.',
      type: 'positive',
    });

    setTimeout(logout, 2000);
  } catch (error) {
    handleError(error);
  }
}
</script>
