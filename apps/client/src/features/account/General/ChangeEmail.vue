<template>
  <form @submit.prevent>
    <TextField
      label="Current email"
      dense
      :model-value="
        appRuntime.realtime.globalCtx.hget('user', authStore().userId, 'email')
      "
      readonly
    />

    <Gap class="h-4" />

    <TextField
      label="New email"
      dense
      v-model="newEmail"
      :maxlength="maxEmailLength"
    />

    <Gap class="h-4" />

    <DeepBtn
      label="Change email"
      type="submit"
      color="primary"
      @click.prevent="_changeEmail()"
    />
  </form>
</template>

<script setup lang="ts">
import { maxEmailLength, sleep, w3cEmailRegex } from '@stdlib/misc';
import { appRuntime } from 'src/core/app-runtime-state';
import { appStorages } from 'src/core/app-storages';
import { authStore } from 'src/core/stores';
import { trpcClient } from 'src/core/trpc';
import { changeEmail } from 'src/features/account/api/change-email';
import { deriveDeviceUserValues } from 'src/features/auth/derive-user-values';
import { logout } from 'src/features/auth/logout';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import TextField from 'src/shared/components/TextField.vue';
import { promptDialog } from 'src/shared/ui/dialog';
import { showToast } from 'src/shared/ui/toast';
import { handleError } from 'src/shared/utils/misc';
import { ref } from 'vue';

const newEmail = ref('');

async function _changeEmail() {
  try {
    const currentEmail = await appRuntime.realtime.hget(
      'user',
      authStore().userId,
      'email',
    );

    if (!w3cEmailRegex.test(newEmail.value)) {
      throw new Error('New email address is invalid.');
    }

    // Old addresses with capital letters may be changed to lowercase
    if (newEmail.value.toLowerCase() === currentEmail) {
      throw new Error('New email address is the same as the current one.');
    }

    const password = await promptDialog({
      title: 'Change email',
      message: 'Enter your password:',
      type: 'password',
      autocomplete: 'current-password',
    });

    // Request email change

    const oldDerivedUserValues = await deriveDeviceUserValues({
      email: currentEmail,
      password,
    });

    const response = await trpcClient.users.account.emailChange.request.mutate({
      oldLoginHash: oldDerivedUserValues.loginHash,

      newEmail: newEmail.value,
    });

    if (response?.emailVerificationCode == null) {
      showToast({
        message: 'A verification code has been sent to the new email address.',
        type: 'positive',
      });
    }

    // Finish email change

    const emailVerificationCode =
      response?.emailVerificationCode ??
      (await promptDialog({
        title: 'Verify the new email',
        message:
          'Enter the verification code sent to the new email:\n\nNote: This action will log you out of all devices.',
      }));

    await changeEmail({
      newEmail: newEmail.value,
      password,
      oldDerivedUserValues: oldDerivedUserValues,
      emailVerificationCode,
    });

    if (appStorages.local.getItem('email') != null) {
      appStorages.local.setItem('email', newEmail.value);
    }

    showToast({
      message: 'Email changed successfully.',
      type: 'positive',
    });

    await sleep(2000);

    await logout();
  } catch (error) {
    handleError(error);
  }
}
</script>
