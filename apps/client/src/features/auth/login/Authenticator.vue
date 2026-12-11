<template>
  <form
    class="grid gap-5"
    novalidate
    @submit.prevent="submit()"
  >
    <Field
      id="otp"
      label="6-digit code"
    >
      <Input
        id="otp"
        ref="codeInput"
        v-model="authenticatorToken"
        name="otp"
        autocomplete="one-time-code"
        inputmode="numeric"
        class="text-center font-mono text-xl! tracking-[0.4em]"
      />
    </Field>

    <Checkbox
      id="remember-device"
      v-model="rememberDevice"
    >
      Remember this device
    </Checkbox>

    <Alert
      v-if="error"
      variant="destructive"
      role="alert"
    >
      {{ error }}
    </Alert>

    <div class="grid gap-2">
      <SubmitButton :busy="busy">Verify</SubmitButton>

      <Button
        variant="ghost"
        class="h-11 w-full"
        :disabled="busy"
        @click="step = 'standard'"
      >
        Back
      </Button>
    </div>

    <div class="text-center text-sm text-muted-foreground">
      Lost your phone?
      <button
        type="button"
        class="cursor-pointer border-0 bg-transparent p-0 text-sm text-link underline underline-offset-2"
        @click="step = 'recovery'"
      >
        Use a recovery code
      </button>
    </div>
  </form>
</template>

<script setup lang="ts">
import { required } from '@stdlib/misc';
import { logInWithPassword } from 'src/features/auth/password-login';
import SubmitButton from 'src/features/auth/ui/SubmitButton.vue';
import { useSubmit } from 'src/features/auth/use-submit';
import Alert from 'src/shared/ui/alert/Alert.vue';
import Button from 'src/shared/ui/button/Button.vue';
import Checkbox from 'src/shared/ui/checkbox/Checkbox.vue';
import Field from 'src/shared/ui/field/Field.vue';
import Input from 'src/shared/ui/input/Input.vue';
import { inject, onMounted, ref } from 'vue';

import { loginFormKey } from './login-form';

const { step, email, password, rememberSession } = required(
  inject(loginFormKey),
  'the login form',
);

const authenticatorToken = ref('');
const rememberDevice = ref(false);

const codeInput = ref<InstanceType<typeof Input>>();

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
