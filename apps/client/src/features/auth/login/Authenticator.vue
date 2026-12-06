<template>
  <div style="font-size: 22px; text-align: center; font-weight: bold">
    Two-factor Authentication
  </div>

  <Gap style="height: 16px" />

  <TextField
    label="6-digit code"
    v-model="authenticatorToken"
    name="otp"
    autocomplete="one-time-code"
    inputmode="numeric"
    :maxlength="6"
  />

  <Gap style="height: 16px" />

  <Checkbox
    label="Remember this device"
    v-model="rememberDevice"
  />

  <Gap style="height: 16px" />

  <div style="display: flex">
    <DeepBtn
      label="Cancel"
      color="secondary"
      style="flex: 1; font-size: 16px; padding: 8px 0px"
      @click="authType = 'standard'"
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

  <Gap style="height: 16px" />

  <div style="text-align: center">
    Lost your phone?
    <a @click="authType = 'recovery'">Use a recovery code</a>
  </div>
</template>

<script setup lang="ts">
import { logInWithPassword } from 'src/features/auth/password-login';
import Checkbox from 'src/shared/components/Checkbox.vue';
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

const authenticatorToken = ref('');
const rememberDevice = ref(false);

async function onSubmit() {
  try {
    if (!/^\d{6}$/.test(authenticatorToken.value)) {
      throw new Error('Please enter a valid 6-digit code.');
    }

    await logInWithPassword({
      email: email.value,
      password: password.value,
      rememberSession: rememberSession.value,

      authenticatorToken: authenticatorToken.value,
      rememberDevice: rememberDevice.value,
    });
  } catch (error: any) {
    handleError(error);
  }
}
</script>
