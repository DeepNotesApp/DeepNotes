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
      style="
        position: absolute;
        opacity: 0;
        width: 0;
        height: 0;
        padding: 0;
        border: 0;
      "
    />

    <PasswordField
      label="Old password"
      name="current-password"
      dense
      autocomplete="current-password"
      v-model="oldPassword"
    />

    <Gap style="height: 16px" />

    <EvaluatedPasswordField
      label="New password"
      name="new-password"
      dense
      autocomplete="new-password"
      v-model="newPassword"
    />

    <Gap style="height: 16px" />

    <PasswordField
      label="Confirm new password"
      name="confirm-new-password"
      dense
      autocomplete="new-password"
      v-model="confirmNewPassword"
    />

    <Gap style="height: 16px" />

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
import { $quasar } from 'src/shared/utils/helpers';
import { asyncDialog, handleError } from 'src/shared/utils/misc';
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
      $quasar().notify({
        html: true,
        message: 'Password is too weak.<br/>Please use a stronger password.',
        type: 'negative',
      });

      return;
    }

    if (zxcvbnResult.score <= 2) {
      await asyncDialog({
        title: 'Weak password',
        html: true,
        message:
          'Your password is relatively weak.<br/>Are you sure you want to continue?',
        style: { width: 'max-content', padding: '4px 8px' },

        focus: 'cancel',

        cancel: { label: 'No', flat: true, color: 'primary' },
        ok: { label: 'Yes', flat: true, color: 'negative' },
      });
    }

    await asyncDialog({
      html: true,
      title: 'Change password',
      message: `Are you sure you want to change password?<br/>
      <span style="color: var(--muted-foreground)">
        <span style="color: red">Note</span>: This action will log you out of all devices.
      </span>`,

      focus: 'cancel',

      cancel: { label: 'No', flat: true, color: 'primary' },
      ok: { label: 'Yes', flat: true, color: 'negative' },
    });

    await changePassword({
      oldPassword: oldPassword.value,
      newPassword: newPassword.value,
    });

    $quasar().notify({
      message: 'Password changed successfully.',
      type: 'positive',
    });

    setTimeout(logout, 2000);
  } catch (error: any) {
    handleError(error);
  }
}
</script>
