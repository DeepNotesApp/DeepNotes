<template>
  <Dialog
    ref="dialogRef"
    title="Password protection"
    delay
    submit="Set password"
    @submit="enablePasswordProtection()"
  >
    <PasswordField
      v-model="password"
      label="New password"
      autocomplete="new-password"
      strength
    />

    <PasswordField
      v-model="repeatPassword"
      label="Repeat new password"
      autocomplete="new-password"
    />
  </Dialog>
</template>

<script setup lang="ts">
import { confirmDialog } from 'src/shared/ui/dialog';
import Dialog from 'src/shared/ui/dialog/Dialog.vue';
import PasswordField from 'src/shared/ui/form/PasswordField.vue';
import { handleError } from 'src/shared/utils/misc';
import { zxcvbn } from 'src/shared/utils/zxcvbn';
import type { Ref } from 'vue';
import { ref } from 'vue';

const dialogRef = ref() as Ref<InstanceType<typeof Dialog>>;

const password = ref('');
const repeatPassword = ref('');

async function enablePasswordProtection() {
  try {
    if (password.value !== repeatPassword.value) {
      throw new Error('Passwords do not match.');
    }

    if ((await zxcvbn(password.value)).score <= 2) {
      await confirmDialog({
        title: 'Weak password',
        message:
          'Your password is relatively weak.\nAre you sure you want to continue?',
        confirm: 'Use it anyway',
      });
    }

    dialogRef.value.ok(password.value);
  } catch (error) {
    handleError(error);
  }
}
</script>
