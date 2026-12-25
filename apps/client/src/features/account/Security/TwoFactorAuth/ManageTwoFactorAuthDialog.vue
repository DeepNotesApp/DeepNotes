<template>
  <CustomDialog
    ref="dialogRef"
    :maximized="maximized"
    :card-style="{
      display: 'flex',
      'flex-direction': 'column',
      position: 'relative',
      width: maximized ? undefined : '400px',
    }"
  >
    <template #header>
      <div class="relative px-5 py-3">
        <DialogTitle
          as="div"
          class="text-xl/8 font-medium"
          >Two-factor authentication</DialogTitle
        >
      </div>
    </template>

    <template #body>
      <div class="relative flex flex-1 flex-col">
        <div class="relative flex flex-col p-5">
          <template v-if="secret == null">
            <DeepBtn
              label="Add another authenticator"
              color="primary"
              @click="showSecret()"
            />
          </template>

          <template v-else>
            <div>Scan the following QR code to add another device:</div>

            <Gap class="h-2" />

            <div>
              <canvas
                ref="canvasElem"
                width="175"
                height="175"
              ></canvas>
            </div>

            <Gap class="h-2" />

            <div>Or use the following code:</div>

            <Gap class="h-2" />

            <TextField
              :model-value="secret"
              readonly
              dense
              copy-btn
            />
          </template>

          <Gap class="h-4" />

          <DeepBtn
            label="Forget trusted devices"
            color="primary"
            @click="forgetTrustedDevices()"
          />
        </div>

        <Separator />

        <div class="relative flex flex-1 flex-col p-5">
          <div>
            If you lose access to your authenticator app, your recovery codes
            will be the only way to regain access to your account:
          </div>

          <Gap class="h-3" />

          <DeepBtn
            label="Regenerate recovery codes"
            color="primary"
            @click="regenerateRecoveryCodes()"
          />
        </div>

        <Separator />

        <div class="relative flex flex-col p-5">
          <DeepBtn
            label="Disable two-factor authentication"
            color="negative"
            @click="disableTwoFactorAuth()"
          />
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex flex-wrap items-center justify-end gap-2 p-2">
        <DeepBtn
          flat
          label="Close"
          color="primary"
          @click="dialogRef.onDialogCancel()"
        />
      </div>
    </template>
  </CustomDialog>
</template>

<script setup lang="ts">
import { BREAKPOINT_SM_MIN } from '@stdlib/misc';
import QRCode from 'qrcode';
import { DialogTitle } from 'reka-ui';
import { uiStore } from 'src/core/stores';
import { trpcClient } from 'src/core/trpc';
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import TextField from 'src/shared/components/TextField.vue';
import { confirmDialog, openDialog, promptDialog } from 'src/shared/ui/dialog';
import { Separator } from 'src/shared/ui/separator';
import { showToast } from 'src/shared/ui/toast';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { computed, nextTick, ref } from 'vue';

import RecoveryCodeDialog from './RecoveryCodeDialog.vue';

const dialogRef = ref() as Ref<InstanceType<typeof CustomDialog>>;

const props = defineProps<{
  loginHash: Uint8Array;
}>();

const maximized = computed(() => uiStore().width < BREAKPOINT_SM_MIN);

const canvasElem = ref<HTMLElement>();
const secret = ref<string>();

async function showSecret() {
  try {
    const authenticatorToken = await promptDialog({
      title: 'Add another authenticator',
      message: 'Enter the current code of your authenticator app:',
      type: 'text',
      inputmode: 'numeric',
      maxlength: 6,
      autocomplete: 'one-time-code',
    });

    const response = await trpcClient.users.account.twoFactorAuth.load.mutate({
      loginHash: props.loginHash,
      authenticatorToken,
    });

    if (response.keyUri == null) {
      return;
    }

    secret.value = response.secret;

    // The canvas exists once the secret is shown
    await nextTick();

    await QRCode.toCanvas(canvasElem.value, response.keyUri, {
      width: 175,
    });
  } catch (error) {
    handleError(error);
  }
}

async function forgetTrustedDevices() {
  try {
    await confirmDialog({
      title: 'Forget trusted devices',
      message:
        'Are you sure you want to forget trusted devices in regard to two-factor authentication?',
    });

    await trpcClient.users.account.twoFactorAuth.forgetTrustedDevices.mutate({
      loginHash: props.loginHash,
    });

    showToast({
      message: 'All trusted devices have been forgotten.',
      type: 'positive',
    });
  } catch (error) {
    handleError(error);
  }
}

async function regenerateRecoveryCodes() {
  try {
    await confirmDialog({
      title: 'Regenerate recovery codes',
      message: 'Are you sure you want to regenerate the recovery codes?',
    });

    const recoveryCodes =
      await trpcClient.users.account.twoFactorAuth.generateRecoveryCodes.mutate(
        { loginHash: props.loginHash },
      );

    openDialog(RecoveryCodeDialog, {
      recoveryCodes,
    });
  } catch (error) {
    handleError(error);
  }
}

async function disableTwoFactorAuth() {
  try {
    await confirmDialog({
      title: 'Disable two-factor authentication',
      message: 'Are you sure you want to disable two-factor authentication?',
    });

    await trpcClient.users.account.twoFactorAuth.disable.mutate({
      loginHash: props.loginHash,
    });

    showToast({
      message: 'Two-factor authentication has been disabled.',
      type: 'positive',
    });

    dialogRef.value.onDialogOK();
  } catch (error) {
    handleError(error);
  }
}
</script>
