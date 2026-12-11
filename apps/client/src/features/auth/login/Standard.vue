<template>
  <form
    class="grid gap-5"
    novalidate
    @submit.prevent="submit()"
  >
    <Field
      id="email"
      label="Email"
    >
      <Input
        id="email"
        v-model="email"
        type="email"
        name="email"
        autocomplete="username"
        :maxlength="maxEmailLength"
      />
    </Field>

    <Field
      id="password"
      label="Password"
    >
      <PasswordInput
        id="password"
        v-model="password"
        name="password"
        autocomplete="current-password"
      />
    </Field>

    <div class="grid gap-3">
      <Checkbox
        id="remember-email"
        v-model="rememberEmail"
      >
        Remember email
      </Checkbox>

      <Checkbox
        id="remember-session"
        v-model="rememberSession"
        hint="Stay logged in on this device. Convenient, but less secure."
      >
        Remember session
      </Checkbox>
    </div>

    <Alert
      v-if="error"
      variant="destructive"
      role="alert"
    >
      {{ error }}
    </Alert>

    <SubmitButton :busy="busy">Log in</SubmitButton>
  </form>
</template>

<script setup lang="ts">
import { maxEmailLength, required, w3cEmailRegex } from '@stdlib/misc';
import { useEventListener } from '@vueuse/core';
import { appStorages } from 'src/core/app-storages';
import { logInWithPassword } from 'src/features/auth/password-login';
import SubmitButton from 'src/features/auth/ui/SubmitButton.vue';
import { useSubmit } from 'src/features/auth/use-submit';
import Alert from 'src/shared/ui/alert/Alert.vue';
import Checkbox from 'src/shared/ui/checkbox/Checkbox.vue';
import Field from 'src/shared/ui/field/Field.vue';
import Input from 'src/shared/ui/input/Input.vue';
import PasswordInput from 'src/shared/ui/input/PasswordInput.vue';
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
