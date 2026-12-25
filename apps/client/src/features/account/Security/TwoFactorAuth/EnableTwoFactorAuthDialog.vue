<template>
  <Dialog
    ref="dialogRef"
    title="Two-factor authentication"
    :loading="loading"
    :submitting="verifying"
    submit="Turn on"
    @submit="verify()"
  >
    <ol class="m-0 grid list-none gap-5 p-0">
      <li class="grid gap-1.5">
        <h3 class="step">1. Get an authenticator app</h3>

        <div class="text-muted-foreground">
          Android:
          <a
            href="https://play.google.com/store/apps/details?id=com.beemdevelopment.aegis"
            target="_blank"
            >Aegis</a
          >,
          <a
            href="https://play.google.com/store/apps/details?id=com.authy.authy"
            target="_blank"
            >Authy</a
          >,
          <a
            href="https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2"
            target="_blank"
            >Google Authenticator</a
          >.
        </div>

        <div class="text-muted-foreground">
          iOS:
          <a
            href="https://apps.apple.com/app/raivo-otp/id1459042137"
            target="_blank"
            >Raivo</a
          >,
          <a
            href="https://apps.apple.com/app/authy/id494168017"
            target="_blank"
            >Authy</a
          >,
          <a
            href="https://apps.apple.com/app/google-authenticator/id388497605"
            target="_blank"
            >Google Authenticator</a
          >.
        </div>
      </li>

      <li class="grid justify-items-start gap-3">
        <h3 class="step">2. Scan this code with it</h3>

        <canvas
          ref="canvasElem"
          width="175"
          height="175"
          class="rounded-md"
        ></canvas>

        <TextField
          label="Or enter this one by hand"
          :model-value="secret"
          class="w-full"
          copyable
          readonly
        />
      </li>

      <li class="grid gap-3">
        <h3 class="step">3. Enter the code it shows</h3>

        <TextField
          v-model="authenticatorToken"
          aria-label="6-digit code"
          placeholder="6-digit code"
          inputmode="numeric"
          autocomplete="one-time-code"
          class="max-w-40"
          :maxlength="6"
        />
      </li>
    </ol>
  </Dialog>
</template>

<script setup lang="ts">
import { sleep } from '@stdlib/misc';
import QRCode from 'qrcode';
import { trpcClient } from 'src/core/trpc';
import { openDialog } from 'src/shared/ui/dialog';
import Dialog from 'src/shared/ui/dialog/Dialog.vue';
import TextField from 'src/shared/ui/form/TextField.vue';
import { showToast } from 'src/shared/ui/toast';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { onMounted, ref, watch } from 'vue';

import RecoveryCodeDialog from './RecoveryCodeDialog.vue';

const dialogRef = ref() as Ref<InstanceType<typeof Dialog>>;

const props = defineProps<{
  loginHash: Uint8Array;
  secret: string;
  keyUri: string;
}>();

const canvasElem = ref<HTMLElement>();

const loading = ref(true);

onMounted(async () => {
  await sleep();

  await QRCode.toCanvas(canvasElem.value, props.keyUri, {
    width: 175,
  });

  loading.value = false;
});

// Verification

const authenticatorToken = ref('');

watch(authenticatorToken, (value) => {
  if (/^\d{6}$/.test(value)) {
    void verify();
  }
});

const verifying = ref(false);

// Once the code is whole, and from the button
async function verify() {
  if (verifying.value) {
    return;
  }

  verifying.value = true;

  try {
    if (!/^\d{6}$/.test(authenticatorToken.value)) {
      throw new Error('Please enter a valid 6-digit code.');
    }

    const recoveryCodes = (
      await trpcClient.users.account.twoFactorAuth.enable.finish.mutate({
        loginHash: props.loginHash,
        authenticatorToken: authenticatorToken.value,
      })
    ).recoveryCodes;

    openDialog(RecoveryCodeDialog, {
      recoveryCodes,
    });

    showToast({
      message: 'Two-factor authentication enabled successfully.',
      type: 'positive',
    });

    dialogRef.value.ok();
  } catch (error) {
    handleError(error);
  } finally {
    verifying.value = false;
  }
}
</script>

<style scoped>
.step {
  margin: 0;
  font-size: var(--text-sm);
  font-weight: 600;
}
</style>
