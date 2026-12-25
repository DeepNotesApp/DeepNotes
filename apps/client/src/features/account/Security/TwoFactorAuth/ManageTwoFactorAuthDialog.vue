<template>
  <Dialog
    ref="dialogRef"
    title="Two-factor authentication"
  >
    <div>
      <FormSection title="Devices">
        <template v-if="secret != null">
          <div class="text-muted-foreground">
            Scan this code with the authenticator app of the other device:
          </div>

          <canvas
            ref="canvasElem"
            width="175"
            height="175"
            class="rounded-md"
          ></canvas>

          <TextField
            label="Or enter this one by hand"
            :model-value="secret"
            readonly
            copyable
          />
        </template>

        <div class="flex flex-wrap gap-2">
          <Button
            v-if="secret == null"
            variant="outline"
            @click="showSecret()"
          >
            Add another authenticator
          </Button>

          <Button
            variant="outline"
            @click="forgetTrustedDevices()"
          >
            Forget trusted devices
          </Button>
        </div>
      </FormSection>

      <FormSection title="Recovery codes">
        <div class="text-muted-foreground">
          If you lose your authenticator app, they are the only way back into
          your account.
        </div>

        <div>
          <Button
            variant="outline"
            @click="regenerateRecoveryCodes()"
          >
            Regenerate recovery codes
          </Button>
        </div>
      </FormSection>

      <FormSection
        title="Turn off"
        danger
      >
        <div>
          <Button
            variant="destructive-outline"
            @click="disableTwoFactorAuth()"
          >
            Disable two-factor authentication
          </Button>
        </div>
      </FormSection>
    </div>
  </Dialog>
</template>

<script setup lang="ts">
import QRCode from 'qrcode';
import { trpcClient } from 'src/core/trpc';
import Button from 'src/shared/ui/button/Button.vue';
import { confirmDialog, openDialog, promptDialog } from 'src/shared/ui/dialog';
import Dialog from 'src/shared/ui/dialog/Dialog.vue';
import FormSection from 'src/shared/ui/form/FormSection.vue';
import TextField from 'src/shared/ui/form/TextField.vue';
import { showToast } from 'src/shared/ui/toast';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { nextTick, ref } from 'vue';

import RecoveryCodeDialog from './RecoveryCodeDialog.vue';

const dialogRef = ref() as Ref<InstanceType<typeof Dialog>>;

const props = defineProps<{
  loginHash: Uint8Array;
}>();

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
      confirm: 'Forget devices',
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
      confirm: 'Regenerate',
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
      confirm: 'Turn off',
      danger: true,
    });

    await trpcClient.users.account.twoFactorAuth.disable.mutate({
      loginHash: props.loginHash,
    });

    showToast({
      message: 'Two-factor authentication has been disabled.',
      type: 'positive',
    });

    dialogRef.value.ok();
  } catch (error) {
    handleError(error);
  }
}
</script>
