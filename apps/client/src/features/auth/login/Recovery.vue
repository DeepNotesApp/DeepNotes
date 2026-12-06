<template>
  <div style="font-size: 22px; text-align: center; font-weight: bold">
    Two-factor Authentication
  </div>

  <Gap style="height: 12px" />

  <div style="text-align: center">
    <span style="color: red">Note: </span>
    <span style="color: var(--muted-foreground)">
      The recovery code provided will be disabled after you use it to log in.
    </span>
  </div>

  <Gap style="height: 12px" />

  <TextField
    label="Recovery code"
    v-model="recoveryCode"
    name="recovery-code"
    autocomplete="off"
    :maxlength="32"
  />

  <Gap style="height: 16px" />

  <div style="display: flex">
    <DeepBtn
      label="Cancel"
      color="secondary"
      style="flex: 1; font-size: 16px; padding: 8px 0px"
      @click="authType = 'authenticator'"
    />

    <Gap style="width: 16px" />

    <DeepBtn
      label="Verify"
      type="submit"
      color="primary"
      style="flex: 1; font-size: 16px; padding: 8px 0px"
      delay
      @click="onSubmit()"
    />
  </div>
</template>

<script setup lang="ts">
import { logInWithPassword } from 'src/features/auth/password-login';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import TextField from 'src/shared/components/TextField.vue';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { inject, ref } from 'vue';

const authType = inject('authType') as Ref<string>;
const email = inject('email') as Ref<string>;
const password = inject('password') as Ref<string>;
const rememberSession = inject('rememberSession') as Ref<boolean>;

const recoveryCode = ref('');

async function onSubmit() {
  try {
    await logInWithPassword({
      email: email.value,
      password: password.value,
      rememberSession: rememberSession.value,

      recoveryCode: recoveryCode.value,
    });
  } catch (error: any) {
    handleError(error);
  }
}
</script>
