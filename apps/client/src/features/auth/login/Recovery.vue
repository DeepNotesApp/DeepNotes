<template>
  <form
    class="grid gap-5"
    novalidate
    @submit.prevent="submit()"
  >
    <TextField
      id="recovery-code"
      ref="codeInput"
      v-model="recoveryCode"
      label="Recovery code"
      name="recovery-code"
      autocomplete="off"
      spellcheck="false"
      input-class="font-mono"
      :maxlength="32"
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
        @click="step = 'authenticator'"
      >
        Back
      </Button>
    </div>
  </form>
</template>

<script setup lang="ts">
import { required } from '@stdlib/misc';
import { logInWithPassword } from 'src/features/auth/password-login';
import { useSubmit } from 'src/features/auth/use-submit';
import Alert from 'src/shared/ui/alert/Alert.vue';
import Button from 'src/shared/ui/button/Button.vue';
import TextField from 'src/shared/ui/form/TextField.vue';
import { inject, onMounted, ref } from 'vue';

import { loginFormKey } from './login-form';

const { step, email, password, rememberSession } = required(
  inject(loginFormKey),
  'the login form',
);

const recoveryCode = ref('');

const codeInput = ref<InstanceType<typeof TextField>>();

onMounted(() => codeInput.value?.focus());

const { busy, error, submit } = useSubmit(
  () =>
    logInWithPassword({
      email: email.value,
      password: password.value,
      rememberSession: rememberSession.value,

      recoveryCode: recoveryCode.value,
    }),
  { leavesPage: true },
);
</script>
