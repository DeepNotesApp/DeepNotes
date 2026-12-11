<template>
  <div>
    <DeepBtn
      v-if="
        appRuntime.realtime.globalCtx.hget(
          'user',
          authStore().userId,
          'two-factor-auth-enabled',
        )
      "
      label="Manage two-factor authentication"
      color="secondary"
      @click="manageTwoFactorAuth"
    />

    <DeepBtn
      v-else
      label="Enable two-factor authentication"
      color="primary"
      @click="enableTwoFactorAuth"
    />
  </div>
</template>

<script setup lang="ts">
import { appRuntime } from 'src/core/app-runtime-state';
import { authStore } from 'src/core/stores';
import { trpcClient } from 'src/core/trpc';
import { deriveDeviceUserValues } from 'src/features/auth/derive-user-values';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import { $quasar } from 'src/shared/utils/helpers';
import { asyncDialog, handleError } from 'src/shared/utils/misc';

import EnableTwoFactorAuthDialog from './EnableTwoFactorAuthDialog.vue';
import ManageTwoFactorAuthDialog from './ManageTwoFactorAuthDialog.vue';

async function enableTwoFactorAuth() {
  try {
    const password = await asyncDialog<string>({
      title: 'Enable two-factor authentication',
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

    const email = await appRuntime.realtime.hget(
      'user',
      authStore().userId,
      'email',
    );

    const loginHash = (await deriveDeviceUserValues({ email, password }))
      .loginHash;

    const response =
      await trpcClient.users.account.twoFactorAuth.enable.request.mutate({
        loginHash,
      });

    $quasar().dialog({
      component: EnableTwoFactorAuthDialog,

      componentProps: {
        loginHash,

        ...response,
      },
    });
  } catch (error) {
    handleError(error);
  }
}

async function manageTwoFactorAuth() {
  try {
    // Use password to load two-factor authentication data

    const password = await asyncDialog<string>({
      title: 'Manage two-factor authentication',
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

    const email = await appRuntime.realtime.hget(
      'user',
      authStore().userId,
      'email',
    );

    const loginHash = (await deriveDeviceUserValues({ email, password }))
      .loginHash;

    // Checks the password before the dialog opens
    await trpcClient.users.account.twoFactorAuth.load.mutate({ loginHash });

    $quasar().dialog({
      component: ManageTwoFactorAuthDialog,

      componentProps: {
        loginHash,
      },
    });
  } catch (error) {
    handleError(error);
  }
}
</script>
