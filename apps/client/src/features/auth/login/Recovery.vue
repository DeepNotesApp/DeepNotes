<template>
  <form
    class="grid gap-5"
    novalidate
    @submit.prevent="submit()"
  >
    <Field
      id="recovery-code"
      label="Recovery code"
    >
      <Input
        id="recovery-code"
        ref="codeInput"
        v-model="recoveryCode"
        name="recovery-code"
        autocomplete="off"
        spellcheck="false"
        class="font-mono"
        :maxlength="32"
      />
    </Field>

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
import SubmitButton from 'src/features/auth/ui/SubmitButton.vue';
import { useSubmit } from 'src/features/auth/use-submit';
import Alert from 'src/shared/ui/alert/Alert.vue';
import Button from 'src/shared/ui/button/Button.vue';
import Field from 'src/shared/ui/field/Field.vue';
import Input from 'src/shared/ui/input/Input.vue';
import { inject, onMounted, ref } from 'vue';

import { loginFormKey } from './login-form';

const { step, email, password, rememberSession } = required(
  inject(loginFormKey),
  'the login form',
);

const recoveryCode = ref('');

const codeInput = ref<InstanceType<typeof Input>>();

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
