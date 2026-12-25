<template>
  <q-form>
    <!-- Lets password managers pair the new password with this account -->
    <input
      type="text"
      name="username"
      autocomplete="username"
      tabindex="-1"
      aria-hidden="true"
      readonly
      :value="
        appRuntime.realtime.globalCtx.hget('user', authStore().userId, 'email')
      "
      class="absolute h-0 w-0 border-0 p-0 opacity-0"
    />

    <PasswordField
      label="Old password"
      name="current-password"
      dense
      autocomplete="current-password"
      v-model="oldPassword"
    />

    <Gap class="h-4" />

    <EvaluatedPasswordField
      label="New password"
      name="new-password"
      dense
      autocomplete="new-password"
      v-model="newPassword"
    />

    <Gap class="h-4" />

    <PasswordField
      label="Confirm new password"
      name="confirm-new-password"
      dense
      autocomplete="new-password"
      v-model="confirmNewPassword"
    />

    <Gap class="h-4" />

    <DeepBtn
      label="Change password"
      type="submit"
      color="primary"
      delay
      @click.prevent="_changePassword()"
    />
  </q-form>
</template>

<script setup lang="ts">
import { QForm } from 'quasar';
import { appRuntime } from 'src/core/app-runtime-state';
import { authStore } from 'src/core/stores';
import { changePassword } from 'src/features/account/api/change-password';
import { logout } from 'src/features/auth/logout';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import EvaluatedPasswordField from 'src/shared/components/EvaluatedPasswordField.vue';
import Gap from 'src/shared/components/Gap.vue';
import PasswordField from 'src/shared/components/PasswordField.vue';
import { confirmDialog } from 'src/shared/ui/dialog';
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
      });
    }

    await confirmDialog({
      title: 'Change password',
      message:
        'Are you sure you want to change password?\n\nNote: This action will log you out of all devices.',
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
