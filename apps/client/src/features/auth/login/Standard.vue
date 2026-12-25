<template>
  <form
    class="grid gap-5"
    novalidate
    @submit.prevent="submit()"
  >
    <TextField
      id="email"
      v-model="email"
      label="Email"
      type="email"
      name="email"
      autocomplete="username"
      :maxlength="maxEmailLength"
    />

    <PasswordField
      id="password"
      v-model="password"
      label="Password"
      name="password"
      autocomplete="current-password"
    />

    <div class="grid gap-3">
      <Checkbox
        id="remember-email"
        v-model="rememberEmail"
        label="Remember email"
      />

      <Checkbox
        id="remember-session"
        v-model="rememberSession"
        label="Remember session"
        hint="Stay logged in on this device. Convenient, but less secure."
      />
    </div>

    <Alert
      v-if="error"
      variant="destructive"
      role="alert"
    >
      {{ error }}
    </Alert>

    <Button
      type="submit"
      class="w-full"
      :loading="busy"
    >
      Log in
    </Button>
  </form>
</template>

<script setup lang="ts">
import { maxEmailLength, required, w3cEmailRegex } from '@stdlib/misc';
import { useEventListener } from '@vueuse/core';
import { appStorages } from 'src/core/app-storages';
import { logInWithPassword } from 'src/features/auth/password-login';
import { useSubmit } from 'src/features/auth/use-submit';
import Alert from 'src/shared/ui/alert/Alert.vue';
import Button from 'src/shared/ui/button/Button.vue';
import Checkbox from 'src/shared/ui/form/Checkbox.vue';
import PasswordField from 'src/shared/ui/form/PasswordField.vue';
import TextField from 'src/shared/ui/form/TextField.vue';
import { inject, onMounted, ref, watch } from 'vue';

import { loginFormKey } from './login-form';

const { step, email, password, rememberSession } = required(
  inject(loginFormKey),
  'the login form',
);

// Email

const rememberEmail = ref(false);

watch([email, rememberEmail], () => {
  if (rememberEmail.value) {
    if (w3cEmailRegex.test(email.value)) {
      appStorages.local.setItem('email', email.value);
    } else {
      appStorages.local.setItem('email', '');
    }
  } else {
    appStorages.local.removeItem('email');
  }
});

onMounted(() => {
  rememberEmail.value = appStorages.local.getItem('email') != null;
});

// Session

onMounted(() => {
  rememberSession.value =
    appStorages.local.getItem('rememberSession') === 'true';
});

watch(rememberSession, () => {
  appStorages.local.setItem('rememberSession', String(rememberSession.value));
});

// Login

const { busy, error, submit, reset } = useSubmit(logIn, { leavesPage: true });

useEventListener(globalThis.window, 'pageshow', (event) => {
  if (event.persisted) {
    reset();
  }
});

async function logIn() {
  if (!w3cEmailRegex.test(email.value)) {
    throw new Error('Invalid email.');
  }

  if (password.value.length === 0) {
    throw new Error('Empty password.');
  }

  try {
    await logInWithPassword({
      email: email.value,
      password: password.value,
      rememberSession: rememberSession.value,
    });
  } catch (thrown) {
    if (
      thrown instanceof Error &&
      thrown.message === 'Requires two-factor authentication.'
    ) {
      step.value = 'authenticator';
    } else {
      throw thrown;
    }
  }
}
</script>
