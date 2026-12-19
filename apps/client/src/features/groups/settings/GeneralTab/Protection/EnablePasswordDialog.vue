<template>
  <CustomDialog
    ref="dialogRef"
    card-style="width: 300px"
  >
    <template #header>
      <div
        style="padding: 12px 20px"
        class="relative"
      >
        <div class="text-xl/8 font-medium">Password protection</div>
      </div>
    </template>

    <template #body>
      <div
        style="padding: 24px"
        class="relative"
      >
        <EvaluatedPasswordField
          label="New password"
          autocomplete="new-password"
          dense
          v-model="password"
        />

        <Gap style="height: 20px" />

        <PasswordField
          label="Repeat new password"
          autocomplete="new-password"
          dense
          v-model="repeatPassword"
        />
      </div>
    </template>

    <template #footer>
      <div class="flex flex-wrap items-center justify-end gap-2 p-2">
        <DeepBtn
          flat
          label="Cancel"
          color="negative"
          @click="dialogRef.onDialogCancel()"
        />

        <DeepBtn
          label="Ok"
          type="submit"
          flat
          color="primary"
          delay
          @click.prevent="enablePasswordProtection"
        />
      </div>
    </template>
  </CustomDialog>
</template>

<script setup lang="ts">
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import EvaluatedPasswordField from 'src/shared/components/EvaluatedPasswordField.vue';
import Gap from 'src/shared/components/Gap.vue';
import PasswordField from 'src/shared/components/PasswordField.vue';
import { asyncDialog, handleError } from 'src/shared/utils/misc';
import { zxcvbn } from 'src/shared/utils/zxcvbn';
import type { Ref } from 'vue';
import { ref } from 'vue';

const dialogRef = ref() as Ref<InstanceType<typeof CustomDialog>>;

const password = ref('');
const repeatPassword = ref('');

async function enablePasswordProtection() {
  try {
    if (password.value !== repeatPassword.value) {
      throw new Error('Passwords do not match.');
    }

    if ((await zxcvbn(password.value)).score <= 2) {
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

    dialogRef.value.onDialogOK(password.value);
  } catch (error) {
    handleError(error);
  }
}
</script>
