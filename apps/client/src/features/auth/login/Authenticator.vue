<template>
  <form
    class="grid gap-5"
    novalidate
    @submit.prevent="submit()"
  >
    <TextField
      id="otp"
      ref="codeInput"
      v-model="authenticatorToken"
      label="6-digit code"
      name="otp"
      autocomplete="one-time-code"
      inputmode="numeric"
      input-class="text-center font-mono text-xl tracking-[0.4em] pointer-coarse:text-xl"
    />

    <Checkbox
      id="remember-device"
      v-model="rememberDevice"
      label="Remember this device"
    />

    <Alert
      v-if="error"
      variant="destructive"
      role="alert"
    >
      {{ error }}
    </Alert>

    <div class="grid gap-2">
      <Button
        type="submit"
        class="w-full"
        :loading="busy"
      >
        Verify
      </Button>

      <Button
        variant="ghost"
        class="w-full"
        :disabled="busy"
        @click="step = 'standard'"
      >
        Back
      </Button>
    </div>

    <div class="text-center text-sm text-muted-foreground">
      Lost your phone?
      <a
        href="#"
        class="underline underline-offset-2"
        @click.prevent="step = 'recovery'"
        >Use a recovery code</a
      >
    </div>
  </form>
</template>

<script setup lang="ts">
import { required } from '@stdlib/misc';
import { logInWithPassword } from 'src/features/auth/password-login';
import { useSubmit } from 'src/features/auth/use-submit';
import Alert from 'src/shared/ui/alert/Alert.vue';
import Button from 'src/shared/ui/button/Button.vue';
import Checkbox from 'src/shared/ui/form/Checkbox.vue';
import TextField from 'src/shared/ui/form/TextField.vue';
import { inject, onMounted, ref } from 'vue';

import { loginFormKey } from './login-form';

const { step, email, password, rememberSession } = required(
  inject(loginFormKey),
  'the login form',
);

const authenticatorToken = ref('');
const rememberDevice = ref(false);

const codeInput = ref<InstanceType<typeof TextField>>();

onMounted(() => codeInput.value?.focus());

const { busy, error, submit } = useSubmit(
  async () => {
    // Authenticator apps show the code in two groups
    const code = authenticatorToken.value.replace(/\s/g, '');

    if (!/^\d{6}$/.test(code)) {
      throw new Error('Please enter a valid 6-digit code.');
    }

    await logInWithPassword({
      email: email.value,
      password: password.value,
      rememberSession: rememberSession.value,

      authenticatorToken: code,
      rememberDevice: rememberDevice.value,
    });
  },
  { leavesPage: true },
);
</script>
